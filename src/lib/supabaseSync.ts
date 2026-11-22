import { Pool } from "pg";

let poolInstance: Pool | null = null;

export function getSupabasePool(): Pool | null {
  const connString = process.env.DATABASE_URL;
  if (!connString) return null;

  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: connString,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    });
    poolInstance.on("error", (err) => {
      console.warn("[SUPABASE POOL WARNING]", err.message);
    });
  }
  return poolInstance;
}

/**
 * Asynchronously synchronizes user balance and status to Supabase
 */
export async function syncUserToSupabase(user: any) {
  const pool = getSupabasePool();
  if (!pool || !user) return;

  try {
    await pool.query(
      `INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referred_by_id, referral_reward_paid)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       ON CONFLICT (telegram_id) DO UPDATE SET
         balance_usdt = EXCLUDED.balance_usdt,
         country_code = EXCLUDED.country_code,
         country_name = EXCLUDED.country_name,
         country_rank = EXCLUDED.country_rank,
         country_points = EXCLUDED.country_points,
         streak = EXCLUDED.streak,
         completed_days = EXCLUDED.completed_days,
         last_checkin_date = EXCLUDED.last_checkin_date,
         referral_reward_paid = EXCLUDED.referral_reward_paid,
         last_active_at = NOW()`,
      [
        user.id,
        String(user.telegram_id),
        user.username,
        user.first_name,
        user.last_name,
        user.auth_token,
        user.balance_usdt,
        user.country_code,
        user.country_name,
        user.country_rank || 1,
        user.country_points || 0,
        user.streak || 0,
        user.completed_days || 0,
        user.last_checkin_date,
        user.referral_code,
        user.referred_by_id,
        user.referral_reward_paid || 0,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC USER ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes transactions to Supabase
 */
export async function syncTransactionToSupabase(tx: any) {
  const pool = getSupabasePool();
  if (!pool || !tx) return;

  try {
    await pool.query(
      `INSERT INTO transactions (id, user_id, type, amount_usdt, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [tx.id, tx.user_id, tx.type, tx.amount_usdt, tx.description]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC TX ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes withdrawals to Supabase
 */
export async function syncWithdrawalToSupabase(w: any) {
  const pool = getSupabasePool();
  if (!pool || !w) return;

  try {
    await pool.query(
      `INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, tx_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         tx_hash = EXCLUDED.tx_hash`,
      [w.id, w.user_id, w.amount_usdt, w.send_usdt, w.wallet_address, w.status, w.tx_hash]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC WITHDRAWAL ERROR]", err.message);
  }
}

/**
 * Pull all data from Supabase into local cache on server boot
 */
export async function pullFromSupabase(sdb: any): Promise<boolean> {
  const pool = getSupabasePool();
  if (!pool) return false;

  try {
    console.log("[SUPABASE] Hydrating local store from Supabase...");
    const client = await pool.connect();
    try {
      const usersRes = await client.query("SELECT * FROM users");
      const insertUser = sdb.prepare(`
        INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referred_by_id, referral_reward_paid)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (telegram_id) DO UPDATE SET
          balance_usdt = excluded.balance_usdt,
          country_code = excluded.country_code,
          country_name = excluded.country_name,
          streak = excluded.streak,
          completed_days = excluded.completed_days,
          last_checkin_date = excluded.last_checkin_date,
          referral_reward_paid = excluded.referral_reward_paid
      `);

      for (const u of usersRes.rows) {
        insertUser.run(
          Number(u.id),
          String(u.telegram_id),
          u.username ?? null,
          u.first_name ?? null,
          u.last_name ?? null,
          u.auth_token ?? "tok_" + u.telegram_id,
          Number(u.balance_usdt) || 2.0,
          u.country_code ?? null,
          u.country_name ?? null,
          Number(u.country_rank) || 1,
          Number(u.country_points) || 0,
          Number(u.streak) || 0,
          Number(u.completed_days) || 0,
          u.last_checkin_date ?? null,
          u.referral_code ?? ("ref_" + u.telegram_id),
          u.referred_by_id ? Number(u.referred_by_id) : null,
          u.referral_reward_paid ? Number(u.referral_reward_paid) : 0
        );
      }

      const txRes = await client.query("SELECT * FROM transactions");
      const insertTx = sdb.prepare(`
        INSERT OR IGNORE INTO transactions (id, user_id, type, amount_usdt, description, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const tx of txRes.rows) {
        insertTx.run(
          String(tx.id),
          Number(tx.user_id),
          String(tx.type || "reward"),
          Number(tx.amount_usdt) || 0,
          tx.description ?? null,
          tx.created_at ? new Date(tx.created_at).toISOString() : new Date().toISOString()
        );
      }

      try {
        const settingsRes = await client.query("SELECT * FROM system_settings WHERE id = 1");
        if (settingsRes.rows.length > 0) {
          const s = settingsRes.rows[0];
          sdb.prepare(`
            INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt)
            VALUES (1, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              welcome_bonus_usdt = excluded.welcome_bonus_usdt,
              referral_reward_usdt = excluded.referral_reward_usdt,
              min_withdraw_usdt = excluded.min_withdraw_usdt,
              withdraw_fee_usdt = excluded.withdraw_fee_usdt,
              prize_pool_usdt = excluded.prize_pool_usdt
          `).run(
            Number(s.welcome_bonus_usdt) || 2.0,
            Number(s.referral_reward_usdt) || 0.5,
            Number(s.min_withdraw_usdt) || 15.0,
            Number(s.withdraw_fee_usdt) || 0.0,
            Number(s.prize_pool_usdt) || 50000.0
          );
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Settings hydration note:", e.message);
      }

      console.log(`[SUPABASE] Hydration SUCCESS: loaded ${usersRes.rows.length} users and ${txRes.rows.length} transactions from Supabase.`);
      return true;
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.warn("[SUPABASE HYDRATION ERROR]", err.message);
    return false;
  }
}

/**
 * Synchronize system settings to Supabase
 */
export async function syncSystemSettingsToSupabase(settings: any) {
  const pool = getSupabasePool();
  if (!pool || !settings) return;

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        id INTEGER PRIMARY KEY,
        welcome_bonus_usdt REAL DEFAULT 2.00,
        referral_reward_usdt REAL DEFAULT 0.50,
        min_withdraw_usdt REAL DEFAULT 15.00,
        withdraw_fee_usdt REAL DEFAULT 0.00,
        prize_pool_usdt REAL DEFAULT 50000.00,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await pool.query(
      `INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, updated_at)
       VALUES (1, $1, $2, $3, $4, $5, NOW())
       ON CONFLICT (id) DO UPDATE SET
         welcome_bonus_usdt = EXCLUDED.welcome_bonus_usdt,
         referral_reward_usdt = EXCLUDED.referral_reward_usdt,
         min_withdraw_usdt = EXCLUDED.min_withdraw_usdt,
         withdraw_fee_usdt = EXCLUDED.withdraw_fee_usdt,
         prize_pool_usdt = EXCLUDED.prize_pool_usdt,
         updated_at = NOW()`,
      [
        Number(settings.welcome_bonus_usdt) || 2.00,
        Number(settings.referral_reward_usdt) || 0.50,
        Number(settings.min_withdraw) || 15.00,
        Number(settings.withdraw_fee) || 0.00,
        Number(settings.prize_pool_usdt) || 50000.00,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SETTINGS SYNC ERROR]", err.message);
  }
}
