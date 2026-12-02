import { Pool } from "pg";
import dns from "node:dns";

// Enforce IPv4 DNS resolution for platforms without outbound IPv6 routing (e.g. Render)
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

let poolInstance: Pool | null = null;

export function getSupabasePool(): Pool {
  const connString = process.env.DATABASE_URL;
  if (!connString) {
    throw new Error("FATAL: DATABASE_URL is missing. Application connects strictly to Supabase (local fallback disabled).");
  }

  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: connString,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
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
  if (!user) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referred_by_id, referral_reward_paid, ton_wallet, evm_wallet)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
       ON CONFLICT (telegram_id) DO UPDATE SET
         balance_usdt = EXCLUDED.balance_usdt,
         country_code = EXCLUDED.country_code,
         country_name = EXCLUDED.country_name,
         country_rank = EXCLUDED.country_rank,
         country_points = EXCLUDED.country_points,
         streak = EXCLUDED.streak,
         completed_days = EXCLUDED.completed_days,
         last_checkin_date = EXCLUDED.last_checkin_date,
         referral_code = EXCLUDED.referral_code,
         referred_by_id = EXCLUDED.referred_by_id,
         referral_reward_paid = EXCLUDED.referral_reward_paid,
         ton_wallet = COALESCE(EXCLUDED.ton_wallet, users.ton_wallet),
         evm_wallet = COALESCE(EXCLUDED.evm_wallet, users.evm_wallet),
         last_active_at = NOW()`,
      [
        user.id,
        String(user.telegram_id),
        user.username || null,
        user.first_name || null,
        user.last_name || null,
        user.auth_token || ("tok_" + user.telegram_id),
        Number(user.balance_usdt) || 2.0,
        user.country_code ?? null,
        user.country_name ?? null,
        user.country_rank || 1,
        user.country_points || 0,
        user.streak || 0,
        user.completed_days || 0,
        user.last_checkin_date ?? null,
        user.referral_code || ("ref_" + user.telegram_id),
        user.referred_by_id ? Number(user.referred_by_id) : null,
        user.referral_reward_paid || 0,
        user.ton_wallet ?? null,
        user.evm_wallet ?? null,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC USER ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes user task progress & claim state to Supabase
 */
export async function syncUserTaskToSupabase(
  userId: number,
  taskId: number,
  state: string,
  adsDone = 0,
  linksDone = 0
) {
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id, task_id) DO UPDATE SET
         state = EXCLUDED.state,
         ads_done = EXCLUDED.ads_done,
         links_done = EXCLUDED.links_done,
         updated_at = NOW()`,
      [userId, taskId, state, adsDone, linksDone]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC USER_TASK ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes transactions to Supabase
 */
export async function syncTransactionToSupabase(tx: any) {
  if (!tx) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO transactions (id, user_id, type, amount_usdt, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [tx.id, tx.user_id, tx.type, tx.amount_usdt, tx.description || tx.type]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC TX ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes withdrawals to Supabase
 */
export async function syncWithdrawalToSupabase(w: any) {
  if (!w) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, tx_hash, fee_paid_usdt, fee_tx_hash, fee_network)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         tx_hash = EXCLUDED.tx_hash,
         fee_paid_usdt = COALESCE(EXCLUDED.fee_paid_usdt, withdrawals.fee_paid_usdt),
         fee_tx_hash = COALESCE(EXCLUDED.fee_tx_hash, withdrawals.fee_tx_hash),
         fee_network = COALESCE(EXCLUDED.fee_network, withdrawals.fee_network)`,
      [
        w.id,
        w.user_id,
        w.amount_usdt,
        w.send_usdt,
        w.wallet_address || w.wallet || "",
        w.status,
        w.tx_hash || null,
        Number(w.fee_paid_usdt) || 0,
        w.fee_tx_hash || null,
        w.fee_network || null,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC WITHDRAWAL ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes admins to Supabase
 */
export async function syncAdminToSupabase(admin: any) {
  if (!admin) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO admins (telegram_id, username, display_name, role, added_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (telegram_id) DO UPDATE SET
         username = EXCLUDED.username,
         display_name = EXCLUDED.display_name,
         role = EXCLUDED.role,
         added_by = EXCLUDED.added_by`,
      [
        String(admin.telegram_id),
        admin.username || null,
        admin.display_name || null,
        admin.role || "admin",
        admin.added_by || "master",
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC ADMIN ERROR]", err.message);
  }
}

/**
 * Delete admin from Supabase
 */
export async function deleteAdminFromSupabase(identifier: string | number) {
  try {
    const pool = getSupabasePool();
    await pool.query(
      `DELETE FROM admins WHERE id = $1 OR telegram_id = $2`,
      [typeof identifier === "number" ? identifier : -1, String(identifier)]
    );
  } catch (err: any) {
    console.warn("[SUPABASE DELETE ADMIN ERROR]", err.message);
  }
}

/**
 * Asynchronously synchronizes tasks to Supabase
 */
export async function syncTaskToSupabase(task: any) {
  if (!task) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         category = EXCLUDED.category,
         reward_usdt = EXCLUDED.reward_usdt,
         reward_points = EXCLUDED.reward_points,
         mode = EXCLUDED.mode,
         url = EXCLUDED.url,
         description = EXCLUDED.description,
         max_ads = EXCLUDED.max_ads,
         total_links = EXCLUDED.total_links,
         is_system = EXCLUDED.is_system,
         is_active = EXCLUDED.is_active`,
      [
        Number(task.id),
        task.title,
        task.category || "daily",
        Number(task.reward_usdt) || 0.10,
        Number(task.reward_points) || 5,
        task.mode || "link",
        task.url || null,
        task.description || "",
        Number(task.max_ads) || 5,
        Number(task.total_links) || 1,
        Number(task.is_system) || 0,
        task.is_active !== undefined ? Number(task.is_active) : 1,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SYNC TASK ERROR]", err.message);
  }
}

/**
 * Delete task from Supabase
 */
export async function deleteTaskFromSupabase(taskId: number) {
  try {
    const pool = getSupabasePool();
    await pool.query(`DELETE FROM user_tasks WHERE task_id = $1`, [taskId]);
    await pool.query(`DELETE FROM tasks WHERE id = $1`, [taskId]);
  } catch (err: any) {
    console.warn("[SUPABASE DELETE TASK ERROR]", err.message);
  }
}

/**
 * Synchronize system settings to Supabase
 */
export async function syncSystemSettingsToSupabase(settings: any) {
  if (!settings) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, admin_ton_wallet, admin_evm_wallet, ton_price_usd, updated_at)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (id) DO UPDATE SET
         welcome_bonus_usdt = EXCLUDED.welcome_bonus_usdt,
         referral_reward_usdt = EXCLUDED.referral_reward_usdt,
         min_withdraw_usdt = EXCLUDED.min_withdraw_usdt,
         withdraw_fee_usdt = EXCLUDED.withdraw_fee_usdt,
         prize_pool_usdt = EXCLUDED.prize_pool_usdt,
         withdrawals_enabled = EXCLUDED.withdrawals_enabled,
         admin_ton_wallet = EXCLUDED.admin_ton_wallet,
         admin_evm_wallet = EXCLUDED.admin_evm_wallet,
         ton_price_usd = EXCLUDED.ton_price_usd,
         updated_at = NOW()`,
      [
        Number(settings.welcome_bonus_usdt) || 2.00,
        Number(settings.referral_reward_usdt) || 0.50,
        Number(settings.min_withdraw) || 15.00,
        Number(settings.withdraw_fee) ?? 0.00,
        Number(settings.prize_pool_usdt) || 50000.00,
        settings.withdrawals_enabled === false || settings.withdrawals_enabled === 0 ? 0 : 1,
        settings.admin_ton_wallet || null,
        settings.admin_evm_wallet || null,
        Number(settings.ton_price_usd) || 5.00,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE SETTINGS SYNC ERROR]", err.message);
  }
}

export async function syncNftToSupabase(nft: any) {
  if (!nft) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO nfts (id, title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         image_url = EXCLUDED.image_url,
         price_ton = EXCLUDED.price_ton,
         price_usdt = EXCLUDED.price_usdt,
         rarity = EXCLUDED.rarity,
         max_supply = EXCLUDED.max_supply,
         minted_count = EXCLUDED.minted_count,
         is_active = EXCLUDED.is_active`,
      [
        Number(nft.id),
        nft.title,
        nft.description || "",
        nft.image_url,
        Number(nft.price_ton) || 1.0,
        Number(nft.price_usdt) || 5.0,
        nft.rarity || "Rare",
        Number(nft.max_supply) || 100,
        Number(nft.minted_count) || 0,
        nft.is_active === 0 ? 0 : 1,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE NFT SYNC ERROR]", err.message);
  }
}

export async function deleteNftFromSupabase(nftId: number) {
  try {
    const pool = getSupabasePool();
    await pool.query(`DELETE FROM nfts WHERE id = $1`, [nftId]);
  } catch (err: any) {
    console.warn("[SUPABASE DELETE NFT ERROR]", err.message);
  }
}

export async function syncNftOrderToSupabase(order: any) {
  if (!order) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO nft_orders (id, user_id, nft_id, amount, currency, network, wallet_address, tx_hash, status, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         wallet_address = COALESCE(EXCLUDED.wallet_address, nft_orders.wallet_address),
         tx_hash = COALESCE(EXCLUDED.tx_hash, nft_orders.tx_hash),
         status = EXCLUDED.status,
         completed_at = EXCLUDED.completed_at`,
      [
        order.id,
        Number(order.user_id),
        Number(order.nft_id),
        Number(order.amount),
        order.currency || "TON",
        order.network || "ton",
        order.wallet_address || null,
        order.tx_hash || null,
        order.status || "pending",
        order.completed_at || null,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE NFT ORDER SYNC ERROR]", err.message);
  }
}

export async function syncUserNftToSupabase(unft: any) {
  if (!unft) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO user_nfts (user_id, nft_id, order_id, purchase_price, currency, network, tx_hash, wallet_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (order_id) DO NOTHING`,
      [
        Number(unft.user_id),
        Number(unft.nft_id),
        unft.order_id,
        Number(unft.purchase_price),
        unft.currency || "TON",
        unft.network || "ton",
        unft.tx_hash,
        unft.wallet_address,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE USER NFT SYNC ERROR]", err.message);
  }
}

/**
 * Synchronize streak configuration to Supabase
 */
export async function syncStreakConfigToSupabase(cfg: any) {
  if (!cfg) return;
  try {
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points, updated_at)
       VALUES (1, $1, $2, $3, NOW())
       ON CONFLICT (id) DO UPDATE SET
         daily_reward_usdt = EXCLUDED.daily_reward_usdt,
         day7_reward_usdt = EXCLUDED.day7_reward_usdt,
         reward_points = EXCLUDED.reward_points,
         updated_at = NOW()`,
      [
        Number(cfg.daily_reward_usdt) || 0.20,
        Number(cfg.day7_reward_usdt) || 2.00,
        Number(cfg.reward_points) || 5,
      ]
    );
  } catch (err: any) {
    console.warn("[SUPABASE STREAK SYNC ERROR]", err.message);
  }
}

/**
 * Pull all data from Supabase into local cache on server boot
 */
export async function pullFromSupabase(sdb: any): Promise<boolean> {
  let pool: Pool;
  try {
    pool = getSupabasePool();
  } catch {
    return false;
  }

  try {
    console.log("[SUPABASE] Hydrating local store from Supabase...");
    const client = await pool.connect();
    try {
      // 0. Ensure new tables & columns exist in Supabase
      try {
        await client.query(`
          ALTER TABLE users ADD COLUMN IF NOT EXISTS ton_wallet TEXT DEFAULT NULL;
          ALTER TABLE users ADD COLUMN IF NOT EXISTS evm_wallet TEXT DEFAULT NULL;
          ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_paid_usdt NUMERIC(12, 2) DEFAULT 0;
          ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_tx_hash TEXT DEFAULT NULL;
          ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_network TEXT DEFAULT NULL;
          ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS withdrawals_enabled INT DEFAULT 1;
          ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_ton_wallet TEXT DEFAULT NULL;
          ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_evm_wallet TEXT DEFAULT NULL;
          ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS ton_price_usd NUMERIC(10, 4) DEFAULT 5.00;

          CREATE TABLE IF NOT EXISTS nfts (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT,
            image_url TEXT NOT NULL,
            price_ton NUMERIC(12, 4) NOT NULL DEFAULT 1.0,
            price_usdt NUMERIC(12, 2) NOT NULL DEFAULT 5.00,
            rarity TEXT DEFAULT 'Rare',
            max_supply INT DEFAULT 100,
            minted_count INT DEFAULT 0,
            is_active INT DEFAULT 1,
            created_at TIMESTAMPTZ DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS nft_orders (
            id TEXT PRIMARY KEY,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            nft_id INT NOT NULL REFERENCES nfts(id) ON DELETE CASCADE,
            amount NUMERIC(12, 4) NOT NULL,
            currency TEXT NOT NULL DEFAULT 'TON',
            network TEXT NOT NULL DEFAULT 'ton',
            wallet_address TEXT,
            tx_hash TEXT UNIQUE,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            completed_at TIMESTAMPTZ DEFAULT NULL
          );

          CREATE TABLE IF NOT EXISTS user_nfts (
            id BIGSERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            nft_id INT NOT NULL REFERENCES nfts(id) ON DELETE CASCADE,
            order_id TEXT UNIQUE NOT NULL,
            purchase_price NUMERIC(12, 4) NOT NULL,
            currency TEXT NOT NULL DEFAULT 'TON',
            network TEXT NOT NULL DEFAULT 'ton',
            tx_hash TEXT NOT NULL,
            wallet_address TEXT NOT NULL,
            purchased_at TIMESTAMPTZ DEFAULT NOW()
          );
        `);
      } catch (schemaErr: any) {
        console.warn("[SUPABASE] Schema auto-migration note:", schemaErr.message);
      }

      // 1. Users
      const usersRes = await client.query("SELECT * FROM users");
      const insertUser = sdb.prepare(`
        INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referred_by_id, referral_reward_paid, ton_wallet, evm_wallet)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (telegram_id) DO UPDATE SET
          balance_usdt = excluded.balance_usdt,
          country_code = excluded.country_code,
          country_name = excluded.country_name,
          country_rank = excluded.country_rank,
          country_points = excluded.country_points,
          streak = excluded.streak,
          completed_days = excluded.completed_days,
          last_checkin_date = excluded.last_checkin_date,
          referral_code = excluded.referral_code,
          referred_by_id = excluded.referred_by_id,
          referral_reward_paid = excluded.referral_reward_paid,
          ton_wallet = COALESCE(excluded.ton_wallet, users.ton_wallet),
          evm_wallet = COALESCE(excluded.evm_wallet, users.evm_wallet)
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
          u.referral_reward_paid ? Number(u.referral_reward_paid) : 0,
          u.ton_wallet ?? null,
          u.evm_wallet ?? null
        );
      }

      // 2. Transactions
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

      // 3. System Settings
      try {
        const settingsRes = await client.query("SELECT * FROM system_settings WHERE id = 1");
        if (settingsRes.rows.length > 0) {
          const s = settingsRes.rows[0];
          sdb.prepare(`
            INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, admin_ton_wallet, admin_evm_wallet, ton_price_usd)
            VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              welcome_bonus_usdt = excluded.welcome_bonus_usdt,
              referral_reward_usdt = excluded.referral_reward_usdt,
              min_withdraw_usdt = excluded.min_withdraw_usdt,
              withdraw_fee_usdt = excluded.withdraw_fee_usdt,
              prize_pool_usdt = excluded.prize_pool_usdt,
              withdrawals_enabled = excluded.withdrawals_enabled,
              admin_ton_wallet = excluded.admin_ton_wallet,
              admin_evm_wallet = excluded.admin_evm_wallet,
              ton_price_usd = excluded.ton_price_usd
          `).run(
            Number(s.welcome_bonus_usdt) || 2.0,
            Number(s.referral_reward_usdt) || 0.5,
            Number(s.min_withdraw_usdt) || 15.0,
            Number(s.withdraw_fee_usdt) ?? 0.0,
            Number(s.prize_pool_usdt) || 50000.0,
            s.withdrawals_enabled === 0 || s.withdrawals_enabled === false ? 0 : 1,
            s.admin_ton_wallet ?? null,
            s.admin_evm_wallet ?? null,
            Number(s.ton_price_usd) || 5.0
          );
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Settings hydration note:", e.message);
      }

      // 4. Withdrawals
      try {
        const wdRes = await client.query("SELECT * FROM withdrawals");
        const insertWd = sdb.prepare(`
          INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, tx_hash, fee_paid_usdt, fee_tx_hash, fee_network, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET
            status = excluded.status,
            tx_hash = excluded.tx_hash,
            fee_paid_usdt = COALESCE(excluded.fee_paid_usdt, withdrawals.fee_paid_usdt),
            fee_tx_hash = COALESCE(excluded.fee_tx_hash, withdrawals.fee_tx_hash),
            fee_network = COALESCE(excluded.fee_network, withdrawals.fee_network)
        `);
        for (const w of wdRes.rows) {
          insertWd.run(
            String(w.id),
            Number(w.user_id),
            Number(w.amount_usdt) || 0,
            Number(w.send_usdt) || 0,
            w.wallet_address || "",
            w.status || "processing",
            w.tx_hash ?? null,
            Number(w.fee_paid_usdt) || 0,
            w.fee_tx_hash ?? null,
            w.fee_network ?? null,
            w.created_at ? new Date(w.created_at).toISOString() : new Date().toISOString()
          );
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Withdrawals hydration note:", e.message);
      }

      // 5. Admins
      try {
        const adminsRes = await client.query("SELECT * FROM admins");
        const insertAdmin = sdb.prepare(`
          INSERT INTO admins (id, telegram_id, username, display_name, role, added_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (telegram_id) DO UPDATE SET
            role = excluded.role,
            display_name = excluded.display_name,
            username = excluded.username,
            added_by = excluded.added_by
        `);
        for (const a of adminsRes.rows) {
          insertAdmin.run(
            Number(a.id),
            String(a.telegram_id),
            a.username ?? null,
            a.display_name ?? null,
            a.role || "admin",
            a.added_by || "code",
            a.created_at ? new Date(a.created_at).toISOString() : new Date().toISOString()
          );
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Admins hydration note:", e.message);
      }

      // 6. Tasks
      try {
        const tasksRes = await client.query("SELECT * FROM tasks");
        if (tasksRes.rows.length > 0) {
          const insertTask = sdb.prepare(`
            INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              title = excluded.title,
              category = excluded.category,
              reward_usdt = excluded.reward_usdt,
              reward_points = excluded.reward_points,
              mode = excluded.mode,
              url = excluded.url,
              description = excluded.description,
              max_ads = excluded.max_ads,
              total_links = excluded.total_links,
              is_system = excluded.is_system,
              is_active = excluded.is_active
          `);
          for (const t of tasksRes.rows) {
            insertTask.run(
              Number(t.id),
              String(t.title),
              String(t.category || "daily"),
              Number(t.reward_usdt) || 0,
              Number(t.reward_points) || 5,
              String(t.mode || "link"),
              t.url ?? null,
              t.description ?? "",
              Number(t.max_ads) || 5,
              Number(t.total_links) || 1,
              Number(t.is_system) || 0,
              t.is_active !== undefined ? Number(t.is_active) : 1
            );
          }
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Tasks hydration note:", e.message);
      }

      // 7. Streak Config
      try {
        const streakRes = await client.query("SELECT * FROM streak_config WHERE id = 1");
        if (streakRes.rows.length > 0) {
          const sc = streakRes.rows[0];
          sdb.prepare(`
            INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points, updated_at)
            VALUES (1, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT (id) DO UPDATE SET
              daily_reward_usdt = excluded.daily_reward_usdt,
              day7_reward_usdt = excluded.day7_reward_usdt,
              reward_points = excluded.reward_points,
              updated_at = CURRENT_TIMESTAMP
          `).run(
            Number(sc.daily_reward_usdt) || 0.20,
            Number(sc.day7_reward_usdt) || 2.00,
            Number(sc.reward_points) || 5
          );
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Streak config hydration note:", e.message);
      }

      // 8. User Tasks (Claimed/Completed tasks state)
      try {
        const utRes = await client.query("SELECT * FROM user_tasks");
        if (utRes.rows.length > 0) {
          const insertUT = sdb.prepare(`
            INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (user_id, task_id) DO UPDATE SET
              state = excluded.state,
              ads_done = excluded.ads_done,
              links_done = excluded.links_done,
              updated_at = excluded.updated_at
          `);
          for (const ut of utRes.rows) {
            insertUT.run(
              Number(ut.user_id),
              Number(ut.task_id),
              String(ut.state || "available"),
              Number(ut.ads_done) || 0,
              Number(ut.links_done) || 0,
              ut.updated_at ? new Date(ut.updated_at).toISOString() : new Date().toISOString()
            );
          }
          console.log(`[SUPABASE] Hydrated ${utRes.rows.length} user_task records from Supabase.`);
        }
      } catch (e: any) {
        console.warn("[SUPABASE] User tasks hydration note:", e.message);
      }

      // 8a. NFTs, Orders & Ownership
      try {
        const nftsRes = await client.query("SELECT * FROM nfts");
        if (nftsRes.rows.length > 0) {
          const insertNft = sdb.prepare(`
            INSERT INTO nfts (id, title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              title = excluded.title,
              description = excluded.description,
              image_url = excluded.image_url,
              price_ton = excluded.price_ton,
              price_usdt = excluded.price_usdt,
              rarity = excluded.rarity,
              max_supply = excluded.max_supply,
              minted_count = excluded.minted_count,
              is_active = excluded.is_active
          `);
          for (const n of nftsRes.rows) {
            insertNft.run(
              Number(n.id),
              String(n.title),
              n.description ?? "",
              String(n.image_url),
              Number(n.price_ton) || 1.0,
              Number(n.price_usdt) || 5.0,
              String(n.rarity || "Rare"),
              Number(n.max_supply) || 100,
              Number(n.minted_count) || 0,
              n.is_active === 0 ? 0 : 1,
              n.created_at ? new Date(n.created_at).toISOString() : new Date().toISOString()
            );
          }
        }

        const ordersRes = await client.query("SELECT * FROM nft_orders");
        if (ordersRes.rows.length > 0) {
          const insertOrder = sdb.prepare(`
            INSERT INTO nft_orders (id, user_id, nft_id, amount, currency, network, wallet_address, tx_hash, status, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              wallet_address = COALESCE(excluded.wallet_address, nft_orders.wallet_address),
              tx_hash = COALESCE(excluded.tx_hash, nft_orders.tx_hash),
              status = excluded.status,
              completed_at = excluded.completed_at
          `);
          for (const o of ordersRes.rows) {
            insertOrder.run(
              String(o.id),
              Number(o.user_id),
              Number(o.nft_id),
              Number(o.amount) || 0,
              String(o.currency || "TON"),
              String(o.network || "ton"),
              o.wallet_address ?? null,
              o.tx_hash ?? null,
              String(o.status || "pending"),
              o.created_at ? new Date(o.created_at).toISOString() : new Date().toISOString(),
              o.completed_at ? new Date(o.completed_at).toISOString() : null
            );
          }
        }

        const userNftsRes = await client.query("SELECT * FROM user_nfts");
        if (userNftsRes.rows.length > 0) {
          const insertUserNft = sdb.prepare(`
            INSERT OR IGNORE INTO user_nfts (user_id, nft_id, order_id, purchase_price, currency, network, tx_hash, wallet_address, purchased_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const un of userNftsRes.rows) {
            insertUserNft.run(
              Number(un.user_id),
              Number(un.nft_id),
              String(un.order_id),
              Number(un.purchase_price) || 0,
              String(un.currency || "TON"),
              String(un.network || "ton"),
              String(un.tx_hash),
              String(un.wallet_address),
              un.purchased_at ? new Date(un.purchased_at).toISOString() : new Date().toISOString()
            );
          }
        }
      } catch (e: any) {
        console.warn("[SUPABASE] NFT hydration note:", e.message);
      }

      // 8b. Reconcile missing task rewards for hydrated users
      try {
        const allUsers = sdb.prepare("SELECT id FROM users").all() as any[];
        for (const u of allUsers) {
          const completedTasks = sdb.prepare(`
            SELECT t.id, t.title, t.reward_usdt, t.reward_points, t.mode, ut.state
            FROM tasks t
            JOIN user_tasks ut ON t.id = ut.task_id
            WHERE ut.user_id = ? AND ut.state = 'done'
          `).all(u.id) as any[];

          const userTxs = sdb.prepare("SELECT type, description, amount_usdt FROM transactions WHERE user_id = ?").all(u.id) as any[];

          let addedUsdt = 0;
          let addedPoints = 0;

          for (const t of completedTasks) {
            const hasTx = userTxs.some((tx: any) => tx.type === "task_reward" && tx.description === t.title);
            if (!hasTx) {
              const rewardUsdt = Number(t.reward_usdt) || 0;
              const rewardPoints = Number(t.reward_points) || 0;
              if (rewardUsdt > 0 || rewardPoints > 0) {
                const txId = `tx_${Date.now()}_task_${t.id}_${Math.random().toString(36).substring(2, 6)}`;
                if (rewardUsdt > 0) {
                  sdb.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'task_reward', ?, ?)")
                    .run(txId, u.id, rewardUsdt, t.title);
                  addedUsdt += rewardUsdt;
                }
                if (rewardPoints > 0) {
                  addedPoints += rewardPoints;
                }
              }
            }
          }

          if (addedUsdt > 0 || addedPoints > 0) {
            sdb.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2), country_points = country_points + ? WHERE id = ?")
              .run(addedUsdt, addedPoints, u.id);
          }
        }
      } catch (e: any) {
        console.warn("[SUPABASE] Task reward reconciliation note:", e.message);
      }

      // 9. Synchronize & recalculate country guild members and points
      try {
        sdb.exec(`
          UPDATE countries SET 
            members = (SELECT COUNT(*) FROM users WHERE country_code = countries.code),
            points = COALESCE((SELECT SUM(country_points) FROM users WHERE country_code = countries.code), 0);
        `);
      } catch (e: any) {
        console.warn("[SUPABASE] Country recalculation note:", e.message);
      }

      console.log(`[SUPABASE] Hydration SUCCESS: loaded data from Supabase.`);
      return true;
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.warn("[SUPABASE HYDRATION ERROR]", err.message);
    if (err?.message && (err.message.includes("ENETUNREACH") || err.message.includes("ETIMEDOUT"))) {
      console.error(
        "\n====================================================================\n" +
        "[SUPABASE IPV4 REQUIREMENT NOTICE]\n" +
        "Render only supports outbound IPv4 connections. If DATABASE_URL connects\n" +
        "to a direct Supabase host (db.*.supabase.co:5432) resolving to IPv6, Render\n" +
        "throws 'connect ENETUNREACH'.\n" +
        "RESOLUTION: In Render Dashboard, change DATABASE_URL to your Supabase\n" +
        "Connection Pooler URL (aws-0-*.pooler.supabase.com:6543) which uses IPv4.\n" +
        "Found in Supabase: Project Settings -> Database -> Connection Pooling -> URI.\n" +
        "====================================================================\n"
      );
    }
    return false;
  }
}
