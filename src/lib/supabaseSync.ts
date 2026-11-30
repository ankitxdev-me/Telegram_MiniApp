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
         referral_code = EXCLUDED.referral_code,
         referred_by_id = EXCLUDED.referred_by_id,
         referral_reward_paid = EXCLUDED.referral_reward_paid,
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
      `INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, tx_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         tx_hash = EXCLUDED.tx_hash`,
      [w.id, w.user_id, w.amount_usdt, w.send_usdt, w.wallet_address || w.wallet || "", w.status, w.tx_hash || null]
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
      // 1. Users
      const usersRes = await client.query("SELECT * FROM users");
      const insertUser = sdb.prepare(`
        INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referred_by_id, referral_reward_paid)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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

      // 4. Withdrawals
      try {
        const wdRes = await client.query("SELECT * FROM withdrawals");
        const insertWd = sdb.prepare(`
          INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, tx_hash, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET
            status = excluded.status,
            tx_hash = excluded.tx_hash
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
