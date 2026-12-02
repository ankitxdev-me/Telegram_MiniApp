import { DatabaseSync } from "node:sqlite";
import dns from "node:dns";
import path from "path";
import fs from "fs";
import crypto from "crypto";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}
import { sendTelegramMessage } from "@/lib/telegram";
import {
  pullFromSupabase,
  getSupabasePool,
  syncUserToSupabase,
  syncUserTaskToSupabase,
  syncTransactionToSupabase,
  syncWithdrawalToSupabase,
  syncAdminToSupabase,
  deleteAdminFromSupabase,
  syncTaskToSupabase,
  deleteTaskFromSupabase,
  syncSystemSettingsToSupabase,
  syncStreakConfigToSupabase,
  syncNftToSupabase,
  deleteNftFromSupabase,
  syncNftOrderToSupabase,
  syncUserNftToSupabase,
} from "@/lib/supabaseSync";
import { WORLD_COUNTRIES } from "../data/worldCountries";

const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "christmas_wallet.sqlite");

let dbInstance: DatabaseSync | null = null;
let hydrationPromise: Promise<boolean> | null = null;

export function ensureHydrated(): Promise<boolean> {
  const db = getDB();
  if (!hydrationPromise) {
    hydrationPromise = pullFromSupabase(db);
  }
  return hydrationPromise;
}

function getDB(): DatabaseSync {
  if (!process.env.DATABASE_URL) {
    throw new Error("FATAL: DATABASE_URL is missing. Application connects strictly to Supabase (local fallback disabled).");
  }

  if (!dbInstance) {
    dbInstance = new DatabaseSync(dbPath);
    try {
      dbInstance.exec("PRAGMA journal_mode = WAL;");
      dbInstance.exec("PRAGMA busy_timeout = 5000;");
      dbInstance.exec("PRAGMA foreign_keys = ON;");
      initSchema(dbInstance);

      if (!hydrationPromise) {
        hydrationPromise = pullFromSupabase(dbInstance);
      }
    } catch (e: any) {
      console.warn("Database initialization notice:", e?.message);
    }
  }
  return dbInstance;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      username TEXT,
      first_name TEXT,
      last_name TEXT,
      auth_token TEXT UNIQUE NOT NULL,
      balance_usdt REAL DEFAULT 2.00,
      country_code TEXT DEFAULT NULL,
      country_name TEXT DEFAULT NULL,
      country_rank INTEGER DEFAULT 1,
      country_points INTEGER DEFAULT 0,
      streak INTEGER DEFAULT 0,
      completed_days INTEGER DEFAULT 0,
      last_checkin_date TEXT DEFAULT NULL,
      referral_code TEXT UNIQUE NOT NULL,
      referred_by_id INTEGER DEFAULT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_active_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(referred_by_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS countries (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      members INTEGER DEFAULT 0,
      points INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      reward_usdt REAL NOT NULL,
      reward_points INTEGER DEFAULT 5,
      mode TEXT NOT NULL,
      url TEXT,
      description TEXT,
      max_ads INTEGER DEFAULT 5,
      total_links INTEGER DEFAULT 1,
      is_system INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS user_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      task_id INTEGER NOT NULL,
      state TEXT DEFAULT 'available',
      ads_done INTEGER DEFAULT 0,
      links_done INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, task_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      amount_usdt REAL NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS withdrawals (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      amount_usdt REAL NOT NULL,
      send_usdt REAL NOT NULL,
      wallet_address TEXT NOT NULL,
      status TEXT DEFAULT 'processing',
      tx_hash TEXT DEFAULT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS streak_config (
      id INTEGER PRIMARY KEY,
      daily_reward_usdt REAL DEFAULT 0.20,
      day7_reward_usdt REAL DEFAULT 2.00,
      reward_points INTEGER DEFAULT 5,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      id INTEGER PRIMARY KEY,
      welcome_bonus_usdt REAL DEFAULT 2.00,
      referral_reward_usdt REAL DEFAULT 0.50,
      min_withdraw_usdt REAL DEFAULT 15.00,
      withdraw_fee_usdt REAL DEFAULT 0.00,
      prize_pool_usdt REAL DEFAULT 50000.00,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      username TEXT,
      display_name TEXT,
      role TEXT NOT NULL DEFAULT 'admin', -- 'master' | 'admin' | 'subadmin'
      added_by TEXT DEFAULT 'code',
      can_manage_tasks INTEGER DEFAULT 1,
      can_manage_withdrawals INTEGER DEFAULT 1,
      can_manage_users INTEGER DEFAULT 1,
      can_broadcast INTEGER DEFAULT 1,
      can_manage_streak INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS nfts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      image_url TEXT NOT NULL,
      price_ton REAL NOT NULL DEFAULT 1.0,
      price_usdt REAL NOT NULL DEFAULT 5.00,
      rarity TEXT DEFAULT 'Rare',
      max_supply INTEGER DEFAULT 100,
      minted_count INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS nft_orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      nft_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'TON',
      network TEXT NOT NULL DEFAULT 'ton',
      wallet_address TEXT,
      tx_hash TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT DEFAULT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(nft_id) REFERENCES nfts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_nfts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      nft_id INTEGER NOT NULL,
      order_id TEXT UNIQUE NOT NULL,
      purchase_price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'TON',
      network TEXT NOT NULL DEFAULT 'ton',
      tx_hash TEXT NOT NULL,
      wallet_address TEXT NOT NULL,
      purchased_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(nft_id) REFERENCES nfts(id) ON DELETE CASCADE
    );
  `);

  // Initialize master admin in database strictly if ADMIN_TELEGRAM_IDS is set
  try {
    const envAdminIds = process.env.ADMIN_TELEGRAM_IDS
      ? process.env.ADMIN_TELEGRAM_IDS.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    if (envAdminIds.length > 0) {
      const masterAdminId = envAdminIds[0];
      const masterRow = db.prepare("SELECT id FROM admins WHERE telegram_id = ?").get(masterAdminId);
      if (!masterRow) {
        db.prepare(`
          INSERT INTO admins (telegram_id, username, display_name, role, added_by)
          VALUES (?, 'master_admin', 'Master Admin', 'master', 'env')
        `).run(masterAdminId);
      }
    }
  } catch (e: any) {
    console.warn("Notice seeding master admin:", e?.message);
  }

  // Initialize streak configuration with default Day 7 = 2.00 USDT
  const streakConfigCount = (db.prepare("SELECT COUNT(*) as cnt FROM streak_config").get() as any)?.cnt || 0;
  if (streakConfigCount === 0) {
    db.prepare(`
      INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points)
      VALUES (1, 0.20, 2.00, 5)
    `).run();
  }

  // Initialize system settings with default values if not present
  const systemSettingsCount = (db.prepare("SELECT COUNT(*) as cnt FROM system_settings").get() as any)?.cnt || 0;
  if (systemSettingsCount === 0) {
    db.prepare(`
      INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt)
      VALUES (1, 2.00, 0.50, 15.00, 0.00, 50000.00)
    `).run();
  }

  // Migration: Ensure referral_reward_paid, ton_wallet, evm_wallet exist in users
  try {
    const colInfo = db.prepare("PRAGMA table_info(users)").all() as any[];
    if (!colInfo.some((c: any) => c.name === "referral_reward_paid")) {
      db.exec("ALTER TABLE users ADD COLUMN referral_reward_paid INTEGER DEFAULT 0;");
    }
    if (!colInfo.some((c: any) => c.name === "ton_wallet")) {
      db.exec("ALTER TABLE users ADD COLUMN ton_wallet TEXT DEFAULT NULL;");
    }
    if (!colInfo.some((c: any) => c.name === "evm_wallet")) {
      db.exec("ALTER TABLE users ADD COLUMN evm_wallet TEXT DEFAULT NULL;");
    }
  } catch (e: any) {
    console.warn("Migration notice (users):", e?.message);
  }

  // Migration: Ensure withdrawals_enabled, admin_ton_wallet, admin_evm_wallet, ton_price_usd exist in system_settings
  try {
    const ssCols = db.prepare("PRAGMA table_info(system_settings)").all() as any[];
    if (!ssCols.some((c: any) => c.name === "withdrawals_enabled")) {
      db.exec("ALTER TABLE system_settings ADD COLUMN withdrawals_enabled INTEGER DEFAULT 1;");
    }
    if (!ssCols.some((c: any) => c.name === "admin_ton_wallet")) {
      db.exec("ALTER TABLE system_settings ADD COLUMN admin_ton_wallet TEXT DEFAULT NULL;");
    }
    if (!ssCols.some((c: any) => c.name === "admin_evm_wallet")) {
      db.exec("ALTER TABLE system_settings ADD COLUMN admin_evm_wallet TEXT DEFAULT NULL;");
    }
    if (!ssCols.some((c: any) => c.name === "ton_price_usd")) {
      db.exec("ALTER TABLE system_settings ADD COLUMN ton_price_usd REAL DEFAULT 5.00;");
    }
  } catch (e: any) {
    console.warn("Migration notice (system_settings):", e?.message);
  }

  // Migration: Ensure fee_paid_usdt, fee_tx_hash, fee_network exist in withdrawals
  try {
    const wdCols = db.prepare("PRAGMA table_info(withdrawals)").all() as any[];
    if (!wdCols.some((c: any) => c.name === "fee_paid_usdt")) {
      db.exec("ALTER TABLE withdrawals ADD COLUMN fee_paid_usdt REAL DEFAULT 0;");
    }
    if (!wdCols.some((c: any) => c.name === "fee_tx_hash")) {
      db.exec("ALTER TABLE withdrawals ADD COLUMN fee_tx_hash TEXT DEFAULT NULL;");
    }
    if (!wdCols.some((c: any) => c.name === "fee_network")) {
      db.exec("ALTER TABLE withdrawals ADD COLUMN fee_network TEXT DEFAULT NULL;");
    }
  } catch (e: any) {
    console.warn("Migration notice (withdrawals):", e?.message);
  }

  // Seed default NFTs if empty
  try {
    const nftCount = (db.prepare("SELECT COUNT(*) as cnt FROM nfts").get() as any)?.cnt || 0;
    if (nftCount === 0) {
      const insertNft = db.prepare(`
        INSERT INTO nfts (id, title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
      `);
      insertNft.run(1, "Santa Genesis Pass", "Exclusive founding member NFT with priority rewards & guild prestige.", "/assets/gift_box_3d.webp", 0.5, 2.50, "Legendary", 100);
      insertNft.run(2, "Golden Crown Crest", "Royal Christmas Guild badge granting verified VIP holder status.", "/assets/country_crown.webp", 1.0, 5.00, "Mythic", 50);
      insertNft.run(3, "Frosty Globe Relic", "Limited winter edition collectible representing global guild unity.", "/assets/country_globe.webp", 0.3, 1.50, "Rare", 250);
    }
  } catch (e: any) {
    console.warn("NFT seed notice:", e?.message);
  }

  // Initialize countries: ensure all world countries are present
  const countryCount = (db.prepare("SELECT COUNT(*) as cnt FROM countries").get() as any)?.cnt || 0;
  if (countryCount < WORLD_COUNTRIES.length) {
    const insertCountry = db.prepare("INSERT OR IGNORE INTO countries (code, name, members, points) VALUES (?, ?, 0, 0)");
    for (const c of WORLD_COUNTRIES) {
      insertCountry.run(c.code, c.name);
    }
  }

  // Initialize tasks with 5 points each
  const taskCount = (db.prepare("SELECT COUNT(*) as cnt FROM tasks").get() as any)?.cnt || 0;
  if (taskCount === 0) {
    const insertTask = db.prepare(`
      INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active)
      VALUES (?, ?, ?, ?, 5, ?, ?, ?, ?, ?, ?, 1)
    `);

    const initialTasks = [
      [101, "Follow Official Telegram Channel", "daily", 0.25, "link", "https://t.me/ChristmasWalletBot", "Join our official media channel for updates", 0, 1, 0],
      [102, "Follow & Retweet on X", "daily", 0.30, "link", "https://x.com", "Support us on X (Twitter)", 0, 1, 0],
      [103, "Watch Short Ads", "daily", 0.10, "ad", null, "Watch short video ads to earn unlimited USDT", 0, 0, 1],
      [104, "Join Country Guild", "special", 0.50, "guild", null, "Join a country guild to earn this reward", 0, 1, 1],
      [105, "Visit Sponsors", "partner", 0.20, "popup", null, "Visit sponsor partner offer to earn rewards instantly", 0, 0, 1],
      [106, "Watch Video Ads", "daily", 0.20, "ad", null, "Watch sponsored video ads to earn 0.20 USDT", 0, 0, 1],
      [107, "Join Official Airdrop Pro", "special", 0.50, "join", "@officialAirdropPro", "Mandatory channel - join to qualify for referral & daily rewards", 0, 1, 1],
      [108, "Join Airdrop Disclaimer", "special", 0.50, "join", "@AirdropDisclaimer", "Mandatory disclaimer channel - join to qualify for referral & daily rewards", 0, 1, 1],
      [109, "Join Airdrop Presents", "special", 0.50, "join", "@Airdrop_Presents", "Mandatory announcements channel - join to qualify for referral & daily rewards", 0, 1, 1],
    ];

    for (const t of initialTasks) {
      insertTask.run(...t);
    }
  }

  // Safe migration: Add is_system and is_active columns if missing
  try {
    const taskCols = db.prepare("PRAGMA table_info(tasks)").all() as any[];
    if (!taskCols.some((c: any) => c.name === "is_system")) {
      db.exec("ALTER TABLE tasks ADD COLUMN is_system INTEGER DEFAULT 0;");
    }
    if (!taskCols.some((c: any) => c.name === "is_active")) {
      db.exec("ALTER TABLE tasks ADD COLUMN is_active INTEGER DEFAULT 1;");
    }
    db.exec(`
      UPDATE tasks SET is_system = 1 WHERE id IN (103, 104, 105, 106, 107, 108, 109) OR mode IN ('guild', 'ad', 'popup', 'join');
      UPDATE tasks SET mode = 'guild' WHERE id = 104;
      UPDATE tasks SET is_active = 1 WHERE is_active IS NULL;
    `);
  } catch (e: any) {
    console.warn("Migration notice (tasks is_system/is_active):", e?.message);
  }
}

// Telegram Authentication Helper (HMAC-SHA256)
export function verifyTelegramAuth(initData: string, botToken: string): { isValid: boolean; user?: any } {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return { isValid: false };

    const keys = Array.from(params.keys())
      .filter((k) => k !== "hash")
      .sort();

    const dataCheckString = keys.map((k) => `${k}=${params.get(k)}`).join("\n");

    const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
    const calculatedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

    if (calculatedHash !== hash) {
      return { isValid: false };
    }

    const userRaw = params.get("user");
    const user = userRaw ? JSON.parse(userRaw) : undefined;
    return { isValid: true, user };
  } catch {
    return { isValid: false };
  }
}

export interface UserRow {
  id: number;
  telegram_id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  auth_token: string;
  balance_usdt: number;
  country_code: string | null;
  country_name: string | null;
  country_rank: number;
  country_points: number;
  streak: number;
  completed_days: number;
  last_checkin_date: string | null;
  referral_code: string;
  referred_by_id: number | null;
  referral_reward_paid?: number;
  ton_wallet?: string | null;
  evm_wallet?: string | null;
  created_at: string;
  last_active_at: string;
}

export const sqliteDB = {
  resetAllToZero: () => {
    const db = getDB();
    // New registration bonus is 2.00 USDT
    db.prepare("UPDATE users SET balance_usdt = 2.00, country_code = NULL, country_name = NULL, country_rank = 1, country_points = 0, streak = 0, completed_days = 0, last_checkin_date = NULL").run();
    db.exec("DELETE FROM countries;");
    const insertCountry = db.prepare("INSERT INTO countries (code, name, members, points) VALUES (?, ?, 0, 0);");
    for (const c of WORLD_COUNTRIES) {
      insertCountry.run(c.code, c.name);
    }
    db.prepare("DELETE FROM transactions").run();
    db.prepare("DELETE FROM withdrawals").run();
    db.prepare("DELETE FROM user_tasks").run();

    const users = db.prepare("SELECT id FROM users").all() as any[];
    for (const u of users) {
      const welcomeTxId = `tx_${Date.now()}_welcome_${u.id}`;
      db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'task_reward', 2.00, 'Welcome Registration Bonus')")
        .run(welcomeTxId, u.id);
    }
  },

  reconcileUserTaskRewards: (userId: number) => {
    const db = getDB();
    try {
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any;
      if (!user) return;

      const completedTasks = db.prepare(`
        SELECT t.id, t.title, t.reward_usdt, t.reward_points, t.mode, ut.state
        FROM tasks t
        JOIN user_tasks ut ON t.id = ut.task_id
        WHERE ut.user_id = ? AND ut.state = 'done'
      `).all(userId) as any[];

      const userTxs = db.prepare("SELECT type, description, amount_usdt FROM transactions WHERE user_id = ?").all(userId) as any[];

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
              db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'task_reward', ?, ?)")
                .run(txId, userId, rewardUsdt, t.title);
              addedUsdt += rewardUsdt;
              syncTransactionToSupabase({ id: txId, user_id: userId, type: "task_reward", amount_usdt: rewardUsdt, description: t.title });
            }
            if (rewardPoints > 0) {
              addedPoints += rewardPoints;
            }
          }
        }
      }

      if (addedUsdt > 0 || addedPoints > 0) {
        console.log(`[RETROACTIVE RECONCILE] User ${userId} auto-credited +${addedUsdt} USDT and +${addedPoints} points for completed tasks`);
        db.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2), country_points = country_points + ? WHERE id = ?")
          .run(addedUsdt, addedPoints, userId);
        const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any;
        if (updated) syncUserToSupabase(updated);
      }
    } catch (err: any) {
      console.warn("[RECONCILE] Error reconciling user task rewards:", err?.message);
    }
  },

  authenticateOrRegister: async (telegramId: string, profile?: { username?: string; first_name?: string; last_name?: string; ref?: string }) => {
    const db = getDB();
    const cleanId = String(telegramId).trim();
    const sysSettings = sqliteDB.getSystemSettings();
    const startingBonus = sysSettings.welcome_bonus_usdt;
    const refReward = sysSettings.referral_reward_usdt;
    const findStmt = db.prepare("SELECT * FROM users WHERE telegram_id = ?");
    let user = findStmt.get(cleanId) as unknown as UserRow | undefined;

    // Safety check: if user not found in local SQLite, query Supabase FIRST before registering as new!
    if (!user && process.env.DATABASE_URL) {
      try {
        const pool = getSupabasePool();
        const sRes = await pool.query("SELECT * FROM users WHERE telegram_id = $1", [cleanId]);
        if (sRes.rows.length > 0) {
          const su = sRes.rows[0];
          db.prepare(`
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
          `).run(
            Number(su.id),
            String(su.telegram_id),
            su.username ?? null,
            su.first_name ?? null,
            su.last_name ?? null,
            su.auth_token ?? ("tok_" + su.telegram_id),
            Number(su.balance_usdt) || 2.0,
            su.country_code ?? null,
            su.country_name ?? null,
            Number(su.country_rank) || 1,
            Number(su.country_points) || 0,
            Number(su.streak) || 0,
            Number(su.completed_days) || 0,
            su.last_checkin_date ?? null,
            su.referral_code ?? ("ref_" + su.telegram_id),
            su.referred_by_id ? Number(su.referred_by_id) : null,
            su.referral_reward_paid ? Number(su.referral_reward_paid) : 0
          );
          user = findStmt.get(cleanId) as unknown as UserRow;
        }
      } catch (err: any) {
        console.warn("[AUTH] Error checking Supabase for existing user:", err.message);
      }
    }

    if (!user) {
      const authToken = crypto.randomBytes(32).toString("hex");
      const refCode = `ref_${cleanId}`;

      let referrerId: number | null = null;
      let referrerTgId: string | null = null;
      if (profile?.ref) {
        const cleanRef = String(profile.ref).replace("ref_", "").trim();
        const refUser = db.prepare(`
          SELECT * FROM users 
          WHERE telegram_id = ? 
             OR referral_code = ? 
             OR referral_code = ? 
             OR CAST(id AS TEXT) = ?
        `).get(cleanRef, cleanRef, `ref_${cleanRef}`, cleanRef) as unknown as UserRow | undefined;
        if (refUser && String(refUser.telegram_id) !== cleanId) {
          referrerId = refUser.id;
          referrerTgId = refUser.telegram_id;
        }
      }

      // New registered user receives starting bonus
      const insertStmt = db.prepare(`
        INSERT INTO users (telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_points, referral_code, referred_by_id, referral_reward_paid)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 0)
      `);

      insertStmt.run(
        cleanId,
        profile?.username || `user_${cleanId}`,
        profile?.first_name || "User",
        profile?.last_name || "",
        authToken,
        startingBonus,
        refCode,
        referrerId
      );

      user = findStmt.get(cleanId) as unknown as UserRow;

      // Send acknowledgement message to referrer
      if (referrerTgId) {
        const invitedName = profile?.first_name || (profile?.username ? `@${profile.username}` : `User #${cleanId}`);
        sendTelegramMessage(
          referrerTgId,
          `🔔 <b>New Referral Registered!</b>\n\n` +
          `User <b>${invitedName}</b> (@${profile?.username || cleanId}) joined using your invite link!\n\n` +
          `⏳ <b>Reward Status: Pending Channel Tasks</b>\n` +
          `To receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`
        ).catch(() => {});
      }

      // Add Welcome Registration Bonus transaction
      const welcomeTxId = `tx_${Date.now()}_welcome_${cleanId}`;
      db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'task_reward', ?, 'Welcome Registration Bonus')")
        .run(welcomeTxId, user.id, startingBonus);

      syncUserToSupabase(user);
      syncTransactionToSupabase({ id: welcomeTxId, user_id: user.id, type: "task_reward", amount_usdt: startingBonus, description: "Welcome Registration Bonus" });
    } else {
      // Update profile info if provided from Telegram
      if (profile?.first_name || profile?.username) {
        db.prepare(`
          UPDATE users 
          SET username = COALESCE(?, username), 
              first_name = COALESCE(?, first_name), 
              last_name = COALESCE(?, last_name), 
              last_active_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `).run(profile.username || null, profile.first_name || null, profile.last_name || null, user.id);
      } else {
        db.prepare("UPDATE users SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?").run(user.id);
      }

      if (!user.referred_by_id && profile?.ref) {
        const cleanRef = String(profile.ref).replace("ref_", "").trim();
        const refUser = db.prepare(`
          SELECT * FROM users 
          WHERE telegram_id = ? 
             OR referral_code = ? 
             OR referral_code = ? 
             OR CAST(id AS TEXT) = ?
        `).get(cleanRef, cleanRef, `ref_${cleanRef}`, cleanRef) as unknown as UserRow | undefined;
        if (refUser && String(refUser.telegram_id) !== cleanId && refUser.id !== user.id) {
          db.prepare("UPDATE users SET referred_by_id = ?, referral_reward_paid = 0 WHERE id = ?").run(refUser.id, user.id);
          user.referred_by_id = refUser.id;
          const invitedName = user.first_name || (user.username ? `@${user.username}` : `User #${cleanId}`);
          sendTelegramMessage(
            refUser.telegram_id,
            `🔔 <b>New Referral Registered!</b>\n\n` +
            `User <b>${invitedName}</b> (@${user.username || cleanId}) joined using your invite link!\n\n` +
            `⏳ <b>Reward Status: Pending Channel Tasks</b>\n` +
            `To receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`
          ).catch(() => {});
        }
      }

      // Re-fetch fresh user after any profile updates
      user = findStmt.get(cleanId) as unknown as UserRow;
      syncUserToSupabase(user);
    }

    // Auto-credit any completed tasks that are missing transaction records
    sqliteDB.reconcileUserTaskRewards(user.id);

    // Ledger balance reconciliation: ensure balance is never less than transaction ledger sum
    try {
      const txSumRow = db.prepare(`
        SELECT COALESCE(SUM(CASE 
          WHEN type = 'withdrawal_debit' THEN -ABS(amount_usdt)
          ELSE amount_usdt 
        END), 0) as total
        FROM transactions WHERE user_id = ?
      `).get(user.id) as any;
      const ledgerBalance = Math.max(0, Math.round((Number(txSumRow?.total) || 0) * 100) / 100);
      if (ledgerBalance > Number(user.balance_usdt)) {
        console.log(`[LEDGER RECONCILE] Restoring user ${user.telegram_id} balance from ${user.balance_usdt} to ledger total ${ledgerBalance} USDT`);
        db.prepare("UPDATE users SET balance_usdt = ? WHERE id = ?").run(ledgerBalance, user.id);
        user.balance_usdt = ledgerBalance;
        syncUserToSupabase(user);
      }
    } catch {}

    const sessionToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(sessionToken, user.id, expiresAt);

    return { user, sessionToken };
  },

  getUserBySession: (sessionToken: string): UserRow | null => {
    const db = getDB();
    const row = db.prepare(`
      SELECT u.*, s.expires_at FROM users u
      JOIN sessions s ON u.id = s.user_id
      WHERE s.token = ?
    `).get(sessionToken) as any;
    if (!row) return null;
    if (row.expires_at) {
      const exp = new Date(row.expires_at).getTime();
      if (!isNaN(exp) && exp < Date.now()) {
        return null;
      }
    }
    return row;
  },

  getUserById: (userId: number): UserRow | null => {
    const db = getDB();
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow | undefined;
    if (user) {
      try {
        sqliteDB.reconcileUserTaskRewards(user.id);
        const txSumRow = db.prepare(`
          SELECT COALESCE(SUM(CASE 
            WHEN type = 'withdrawal_debit' THEN -amount_usdt 
            ELSE amount_usdt 
          END), 0) as total
          FROM transactions WHERE user_id = ?
        `).get(user.id) as any;
        const ledgerBalance = Math.max(0, Math.round((Number(txSumRow?.total) || 0) * 100) / 100);
        if (ledgerBalance > Number(user.balance_usdt)) {
          db.prepare("UPDATE users SET balance_usdt = ? WHERE id = ?").run(ledgerBalance, user.id);
          user.balance_usdt = ledgerBalance;
          syncUserToSupabase(user);
        }
      } catch {}
    }
    return user || null;
  },

  getUserByTelegramId: (telegramId: string): UserRow | null => {
    const db = getDB();
    const cleanId = String(telegramId).trim();
    const user = db.prepare("SELECT * FROM users WHERE telegram_id = ?").get(cleanId) as unknown as UserRow | undefined;
    if (user) {
      try {
        const txSumRow = db.prepare(`
          SELECT COALESCE(SUM(CASE 
            WHEN type = 'withdrawal_debit' THEN -amount_usdt 
            ELSE amount_usdt 
          END), 0) as total
          FROM transactions WHERE user_id = ?
        `).get(user.id) as any;
        const ledgerBalance = Math.max(0, Math.round((Number(txSumRow?.total) || 0) * 100) / 100);
        if (ledgerBalance > Number(user.balance_usdt)) {
          db.prepare("UPDATE users SET balance_usdt = ? WHERE id = ?").run(ledgerBalance, user.id);
          user.balance_usdt = ledgerBalance;
          syncUserToSupabase(user);
        }
      } catch {}
    }
    return user || null;
  },

  syncUserBalance: (userId: number, balance: number, streak?: number, completed_days?: number) => {
    const db = getDB();
    const cleanBal = Number(Number(balance || 0).toFixed(2));
    if (streak !== undefined && completed_days !== undefined) {
      db.prepare("UPDATE users SET balance_usdt = ?, streak = ?, completed_days = ? WHERE id = ?").run(cleanBal, streak, completed_days, userId);
    } else {
      db.prepare("UPDATE users SET balance_usdt = ? WHERE id = ?").run(cleanBal, userId);
    }
    const updated = sqliteDB.getUserById(userId);
    if (updated) syncUserToSupabase(updated);
  },

  getReferralStats: (userId: number) => {
    const db = getDB();
    const countRow = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = ?").get(userId) as any;
    const refCount = countRow?.cnt || 0;
    const earnedRow = db.prepare("SELECT COALESCE(SUM(amount_usdt), 0) as total FROM transactions WHERE user_id = ? AND type = 'referral_reward'").get(userId) as any;
    const pendingRow = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = ? AND (referral_reward_paid = 0 OR referral_reward_paid IS NULL)").get(userId) as any;
    return {
      referral_count: refCount,
      // If user has 0 referrals, referral_earned MUST strictly be 0
      referral_earned: refCount === 0 ? 0 : Number(earnedRow?.total || 0),
      referral_pending: refCount === 0 ? 0 : (pendingRow?.cnt || 0),
    };
  },

  checkAndAwardReferralReward: async (userId: number): Promise<{ awarded: boolean; referrerTelegramId?: string; message?: string }> => {
    const db = getDB();
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any;
    if (!user || !user.referred_by_id) {
      return { awarded: false };
    }

    if (user.referral_reward_paid === 1) {
      return { awarded: false };
    }

    // Dynamic query for mandatory channel joining tasks in the database (mode = 'join')
    const channelTasks = db.prepare(`
      SELECT id, title, url, mode FROM tasks 
      WHERE mode = 'join'
    `).all() as any[];

    if (!channelTasks || channelTasks.length === 0) {
      return { awarded: false };
    }

    // Check which channel tasks this user has completed
    const completedTasks = db.prepare(`
      SELECT task_id FROM user_tasks 
      WHERE user_id = ? AND state = 'done'
    `).all(userId) as any[];

    const completedSet = new Set(completedTasks.map((t: any) => t.task_id));

    // Verify all channel tasks are completed
    const allCompleted = channelTasks.every((t: any) => completedSet.has(t.id));
    if (!allCompleted) {
      return { awarded: false };
    }

    // User has completed all channel tasks!
    const referrer = db.prepare("SELECT * FROM users WHERE id = ?").get(user.referred_by_id) as any;
    if (!referrer) {
      return { awarded: false };
    }

    // Mark referral as paid
    db.prepare("UPDATE users SET referral_reward_paid = 1 WHERE id = ?").run(userId);

    // Award dynamic referral reward to referrer from system settings
    const sysSettings = sqliteDB.getSystemSettings();
    const rewardUsdt = sysSettings.referral_reward_usdt || 0.50;
    db.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2) WHERE id = ?").run(rewardUsdt, referrer.id);

    // Create transaction record for referrer
    const txId = `tx_${Date.now()}_ref_${user.id}`;
    const userNameDisplay = user.username ? `@${user.username}` : (user.first_name || `User #${user.telegram_id}`);
    db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'referral_reward', ?, ?)")
      .run(txId, referrer.id, rewardUsdt, `Referral reward for ${userNameDisplay} joining all channels`);

    const updatedUser = sqliteDB.getUserById(userId);
    if (updatedUser) syncUserToSupabase(updatedUser);
    const updatedReferrer = sqliteDB.getUserById(referrer.id);
    if (updatedReferrer) syncUserToSupabase(updatedReferrer);
    syncTransactionToSupabase({ id: txId, user_id: referrer.id, type: "referral_reward", amount_usdt: rewardUsdt, description: `Referral reward for ${userNameDisplay} joining all channels` });

    // Send Telegram celebratory notification to referrer
    const botMessage = 
      `🎉 <b>Referral Reward Credited!</b>\n\n` +
      `Your referral <b>${user.first_name || user.username || 'User'}</b> (${userNameDisplay}) has joined all required Telegram channels!\n\n` +
      `💰 <b>+${rewardUsdt.toFixed(2)} USDT</b> has been added to your wallet balance! 🚀\n` +
      `Open your Mini App to check your updated balance.`;

    await sendTelegramMessage(referrer.telegram_id, botMessage);

    return {
      awarded: true,
      referrerTelegramId: referrer.telegram_id,
      message: `Referral reward of ${rewardUsdt} USDT awarded to referrer ${referrer.telegram_id}`,
    };
  },

  getUserTasks: (userId: number) => {
    const db = getDB();
    const stmt = db.prepare(`
      SELECT t.*, 
        (CASE WHEN t.mode = 'ad' OR t.mode = 'popup' THEN 'available' ELSE COALESCE(ut.state, 'available') END) as state,
        (CASE WHEN t.mode = 'ad' OR t.mode = 'popup' THEN 'available' ELSE COALESCE(ut.state, 'available') END) as user_state,
        COALESCE(ut.ads_done, 0) as ads_done,
        COALESCE(ut.links_done, 0) as links_done
      FROM tasks t
      LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = ?
      WHERE t.is_active IS NULL OR t.is_active = 1
      ORDER BY t.id ASC
    `);
    return stmt.all(userId);
  },

  updateUserTask: (userId: number, taskId: number, state: string, adsDone = 0, linksDone = 0) => {
    const db = getDB();
    const upsertStmt = db.prepare(`
      INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, task_id) DO UPDATE SET
        state = excluded.state,
        ads_done = excluded.ads_done,
        links_done = excluded.links_done,
        updated_at = CURRENT_TIMESTAMP
    `);
    upsertStmt.run(userId, taskId, state, adsDone, linksDone);
    syncUserTaskToSupabase(userId, taskId, state, adsDone, linksDone);
  },

  addPoints: (userId: number, points: number) => {
    const db = getDB();
    const user = sqliteDB.getUserById(userId);
    if (!user) return;
    db.prepare("UPDATE users SET country_points = country_points + ? WHERE id = ?").run(points, userId);
    if (user.country_code) {
      db.prepare("UPDATE countries SET points = points + ? WHERE code = ?").run(points, user.country_code);
    }
    const updated = sqliteDB.getUserById(userId);
    if (updated) syncUserToSupabase(updated);
  },

  claimDailyCheckin: (userId: number, customRewardUsdt?: number, customRewardPoints?: number) => {
    const db = getDB();
    const user = sqliteDB.getUserById(userId);
    if (!user) throw new Error("User not found");

    const todayStr = new Date().toISOString().split("T")[0];
    if (user.last_checkin_date === todayStr) {
      throw new Error("Already checked in today. Please return tomorrow.");
    }

    const nextDays = (user.completed_days % 7) + 1;
    const nextStreak = user.streak + 1;
    const config = sqliteDB.getStreakConfig();

    const isDay7 = nextDays === 7;
    const dailyReward = config.daily_reward_usdt !== undefined ? Number(config.daily_reward_usdt) : 0.20;
    // Extra bonus received specifically upon completing 7 days
    const extraStreakBonus = isDay7 ? (config.day7_reward_usdt !== undefined ? Number(config.day7_reward_usdt) : 2.00) : 0;
    const totalRewardUsdt = Number((dailyReward + extraStreakBonus).toFixed(2));
    const rewardPoints = config.reward_points || 5;

    const newBalance = Number((user.balance_usdt + totalRewardUsdt).toFixed(2));
    const newPoints = user.country_points + rewardPoints;

    db.prepare(`
      UPDATE users 
      SET balance_usdt = ?, streak = ?, completed_days = ?, last_checkin_date = ?, country_points = ?
      WHERE id = ?
    `).run(newBalance, nextStreak, nextDays, todayStr, newPoints, userId);

    if (user.country_code) {
      db.prepare("UPDATE countries SET points = points + ? WHERE code = ?").run(rewardPoints, user.country_code);
    }

    // 1. Daily Check-in Transaction
    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, ?, ?, ?)")
      .run(txId, userId, "checkin_reward", dailyReward, `Day ${nextDays} Daily Check-in ($${dailyReward.toFixed(2)} USDT)`);

    // 2. Extra 7-Day Streak Completion Bonus Transaction (if Day 7)
    let bonusTxId: string | null = null;
    if (isDay7 && extraStreakBonus > 0) {
      bonusTxId = `tx_${Date.now() + 1}_${Math.random().toString(36).substring(2, 7)}`;
      db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, ?, ?, ?)")
        .run(bonusTxId, userId, "checkin_reward", extraStreakBonus, `🔥 7-Day Streak Completion Extra Bonus ($${extraStreakBonus.toFixed(2)} USDT)`);
    }

    const updatedUser = sqliteDB.getUserById(userId);
    if (updatedUser) syncUserToSupabase(updatedUser);
    syncTransactionToSupabase({ id: txId, user_id: userId, type: "checkin_reward", amount_usdt: dailyReward, description: `Day ${nextDays} Daily Check-in ($${dailyReward.toFixed(2)} USDT)` });
    if (bonusTxId) {
      syncTransactionToSupabase({ id: bonusTxId, user_id: userId, type: "checkin_reward", amount_usdt: extraStreakBonus, description: `🔥 7-Day Streak Completion Extra Bonus ($${extraStreakBonus.toFixed(2)} USDT)` });
    }

    return {
      newBalance,
      nextStreak,
      nextDays,
      checked_today: true,
      dailyReward,
      extraStreakBonus,
      rewardUsdt: totalRewardUsdt,
      rewardPoints,
      newPoints,
      isDay7,
      streakConfig: config,
    };
  },

  getStreakConfig: () => {
    const db = getDB();
    const row = db.prepare("SELECT daily_reward_usdt, day7_reward_usdt, reward_points FROM streak_config WHERE id = 1").get() as any;
    if (!row) {
      return { daily_reward_usdt: 0.20, day7_reward_usdt: 2.00, reward_points: 5 };
    }
    return {
      daily_reward_usdt: Number(row.daily_reward_usdt) || 0.20,
      day7_reward_usdt: Number(row.day7_reward_usdt) || 2.00,
      reward_points: Number(row.reward_points) || 5,
    };
  },

  updateStreakConfig: (dailyRewardUsdt: number, day7RewardUsdt: number, rewardPoints: number) => {
    const db = getDB();
    db.prepare(`
      INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points, updated_at)
      VALUES (1, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        daily_reward_usdt = excluded.daily_reward_usdt,
        day7_reward_usdt = excluded.day7_reward_usdt,
        reward_points = excluded.reward_points,
        updated_at = CURRENT_TIMESTAMP
    `).run(dailyRewardUsdt, day7RewardUsdt, rewardPoints);

    syncStreakConfigToSupabase({ daily_reward_usdt: dailyRewardUsdt, day7_reward_usdt: day7RewardUsdt, reward_points: rewardPoints });
    return sqliteDB.getStreakConfig();
  },

  getSystemSettings: () => {
    const db = getDB();
    const row = db.prepare("SELECT welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, admin_ton_wallet, admin_evm_wallet, ton_price_usd FROM system_settings WHERE id = 1").get() as any;
    const defaultTonWallet = process.env.NEXT_PUBLIC_ADMIN_TON_WALLET || process.env.ADMIN_TON_WALLET || "";
    const defaultEvmWallet = process.env.NEXT_PUBLIC_ADMIN_EVM_WALLET || process.env.ADMIN_EVM_WALLET || "";
    if (!row) {
      return {
        welcome_bonus_usdt: 2.00,
        referral_reward_usdt: 0.50,
        min_withdraw: 15.00,
        withdraw_fee: 0.50,
        prize_pool_usdt: 50000.00,
        withdrawals_enabled: true,
        admin_ton_wallet: defaultTonWallet,
        admin_evm_wallet: defaultEvmWallet,
        ton_price_usd: 5.00,
      };
    }
    return {
      welcome_bonus_usdt: Number(row.welcome_bonus_usdt) || 2.00,
      referral_reward_usdt: Number(row.referral_reward_usdt) || 0.50,
      min_withdraw: Number(row.min_withdraw_usdt) || 15.00,
      withdraw_fee: row.withdraw_fee_usdt !== null && row.withdraw_fee_usdt !== undefined ? Number(row.withdraw_fee_usdt) : 0.00,
      prize_pool_usdt: Number(row.prize_pool_usdt) || 50000.00,
      withdrawals_enabled: row.withdrawals_enabled === 0 ? false : true,
      admin_ton_wallet: row.admin_ton_wallet || defaultTonWallet,
      admin_evm_wallet: row.admin_evm_wallet || defaultEvmWallet,
      ton_price_usd: Number(row.ton_price_usd) || 5.00,
    };
  },

  updateSystemSettings: (settings: {
    welcome_bonus_usdt?: number;
    referral_reward_usdt?: number;
    min_withdraw?: number;
    min_withdraw_usdt?: number;
    withdraw_fee?: number;
    withdraw_fee_usdt?: number;
    prize_pool_usdt?: number;
    withdrawals_enabled?: boolean | number;
    admin_ton_wallet?: string;
    admin_evm_wallet?: string;
    ton_price_usd?: number;
  }) => {
    const db = getDB();
    const current = sqliteDB.getSystemSettings();
    const welcome = settings.welcome_bonus_usdt !== undefined ? Math.max(0, Number(settings.welcome_bonus_usdt)) : current.welcome_bonus_usdt;
    const referral = settings.referral_reward_usdt !== undefined ? Math.max(0, Number(settings.referral_reward_usdt)) : current.referral_reward_usdt;
    const minWd = settings.min_withdraw !== undefined ? Math.max(0, Number(settings.min_withdraw)) : (settings.min_withdraw_usdt !== undefined ? Math.max(0, Number(settings.min_withdraw_usdt)) : current.min_withdraw);
    const fee = settings.withdraw_fee !== undefined ? Math.max(0, Number(settings.withdraw_fee)) : (settings.withdraw_fee_usdt !== undefined ? Math.max(0, Number(settings.withdraw_fee_usdt)) : current.withdraw_fee);
    const prize = settings.prize_pool_usdt !== undefined ? Math.max(0, Number(settings.prize_pool_usdt)) : current.prize_pool_usdt;
    const wdEnabled = settings.withdrawals_enabled !== undefined
      ? (settings.withdrawals_enabled === false || settings.withdrawals_enabled === 0 ? 0 : 1)
      : (current.withdrawals_enabled ? 1 : 0);
    const adminTon = settings.admin_ton_wallet !== undefined ? String(settings.admin_ton_wallet).trim() : (current.admin_ton_wallet || "");
    const adminEvm = settings.admin_evm_wallet !== undefined ? String(settings.admin_evm_wallet).trim() : (current.admin_evm_wallet || "");
    const tonPrice = settings.ton_price_usd !== undefined ? Math.max(0.01, Number(settings.ton_price_usd)) : (current.ton_price_usd || 5.00);

    db.prepare(`
      INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, admin_ton_wallet, admin_evm_wallet, ton_price_usd, updated_at)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        welcome_bonus_usdt = excluded.welcome_bonus_usdt,
        referral_reward_usdt = excluded.referral_reward_usdt,
        min_withdraw_usdt = excluded.min_withdraw_usdt,
        withdraw_fee_usdt = excluded.withdraw_fee_usdt,
        prize_pool_usdt = excluded.prize_pool_usdt,
        withdrawals_enabled = excluded.withdrawals_enabled,
        admin_ton_wallet = excluded.admin_ton_wallet,
        admin_evm_wallet = excluded.admin_evm_wallet,
        ton_price_usd = excluded.ton_price_usd,
        updated_at = CURRENT_TIMESTAMP
    `).run(welcome, referral, minWd, fee, prize, wdEnabled, adminTon || null, adminEvm || null, tonPrice);

    const updatedSettings = sqliteDB.getSystemSettings();
    syncSystemSettingsToSupabase(updatedSettings);
    return updatedSettings;
  },

  joinCountry: (userId: number, countryCode: string, countryName: string) => {
    const db = getDB();
    const user = sqliteDB.getUserById(userId);
    if (!user) throw new Error("User not found");

    db.prepare(`
      UPDATE users 
      SET country_code = ?, country_name = ?
      WHERE id = ?
    `).run(countryCode, countryName, userId);

    const updated = sqliteDB.getUserById(userId);
    if (updated) syncUserToSupabase(updated);

    // Automatically recalculate members and points from real users
    db.exec(`
      UPDATE countries SET 
        members = (SELECT COUNT(*) FROM users WHERE country_code = countries.code),
        points = COALESCE((SELECT SUM(country_points) FROM users WHERE country_code = countries.code), 0);
    `);

    const countries = sqliteDB.getCountries();
    const joinedCountry = countries.find((c) => c.code === countryCode);

    return {
      code: countryCode,
      name: countryName,
      rank: joinedCountry?.rank || 1,
      members: joinedCountry?.members || 1,
      points: joinedCountry?.points || (user.country_points || 0),
    };
  },

  getCountries: () => {
    const db = getDB();

    // Ensure member counts and points are always 100% accurate based on real users
    db.exec(`
      UPDATE countries SET 
        members = (SELECT COUNT(*) FROM users WHERE country_code = countries.code),
        points = COALESCE((SELECT SUM(country_points) FROM users WHERE country_code = countries.code), 0);
    `);

    // Countries with members or points are ranked first (points DESC, members DESC, name ASC)
    const activeCountries = db.prepare(`
      SELECT c.*
      FROM countries c
      WHERE c.members > 0 OR c.points > 0
      ORDER BY c.points DESC, c.members DESC, c.name ASC
    `).all() as any[];

    // Unjoined countries (0 members, 0 points) are arranged ALPHABETICALLY (A to Z) as unranked (rank: 0)
    const unjoinedCountries = db.prepare(`
      SELECT c.*
      FROM countries c
      WHERE c.members = 0 AND c.points = 0
      ORDER BY c.name ASC
    `).all() as any[];

    const rankedList = activeCountries.map((c, index) => ({
      code: c.code,
      name: c.name,
      rank: index + 1,
      members: c.members || 0,
      points: c.points || 0,
      is_ranked: true,
    }));

    const unrankedList = unjoinedCountries.map((c) => ({
      code: c.code,
      name: c.name,
      rank: 0, // Unranked in starting
      members: 0,
      points: 0,
      is_ranked: false,
    }));

    return [...rankedList, ...unrankedList];
  },

  getGuildMembers: (countryCode: string, currentUserId?: number) => {
    const db = getDB();
    const rows = db.prepare(`
      SELECT id, username, first_name, last_name, country_points
      FROM users
      WHERE country_code = ?
      ORDER BY country_points DESC, id ASC
      LIMIT 50
    `).all(countryCode) as any[];

    return rows.map((u, index) => ({
      name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`,
      points: u.country_points || 0,
      rank: index + 1,
      id: u.id,
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  getGlobalLeaderboard: (currentUserId?: number) => {
    const db = getDB();
    const rows = db.prepare(`
      SELECT u.id, u.username, u.first_name, u.last_name, u.country_code, u.balance_usdt,
        (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) as referrals,
        (CASE 
          WHEN (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) = 0 THEN 0
          ELSE COALESCE((SELECT SUM(amount_usdt) FROM transactions t WHERE t.user_id = u.id AND t.type = 'referral_reward'), 0)
        END) as earned_usdt
      FROM users u
      ORDER BY referrals DESC, u.balance_usdt DESC
      LIMIT 20
    `).all() as any[];

    return rows.map((u, index) => ({
      rank: index + 1,
      name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`,
      country_code: u.country_code || null,
      referrals: u.referrals || 0,
      earned_usdt: u.earned_usdt || 0,
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  getCountryLeaderboard: (countryCode: string, currentUserId?: number) => {
    const db = getDB();
    const rows = db.prepare(`
      SELECT u.id, u.username, u.first_name, u.last_name, u.country_code, u.balance_usdt,
        (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) as referrals,
        (CASE 
          WHEN (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) = 0 THEN 0
          ELSE COALESCE((SELECT SUM(amount_usdt) FROM transactions t WHERE t.user_id = u.id AND t.type = 'referral_reward'), 0)
        END) as earned_usdt
      FROM users u
      WHERE u.country_code = ?
      ORDER BY referrals DESC, u.balance_usdt DESC
      LIMIT 20
    `).all(countryCode) as any[];

    return rows.map((u, index) => ({
      rank: index + 1,
      name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`,
      country_code: u.country_code || countryCode,
      referrals: u.referrals || 0,
      earned_usdt: u.earned_usdt || 0,
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  addTransaction: (userId: number, type: string, amount: number, description?: string) => {
    const db = getDB();
    const id = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, ?, ?, ?)")
      .run(id, userId, type, amount, description || type);

    db.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2) WHERE id = ?").run(amount, userId);

    syncTransactionToSupabase({ id, user_id: userId, type, amount_usdt: amount, description: description || type });
    const u = sqliteDB.getUserById(userId);
    if (u) syncUserToSupabase(u);

    return id;
  },

  getUserTransactions: (userId: number) => {
    const db = getDB();
    return db.prepare("SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").all(userId);
  },

  requestWithdrawal: (
    userId: number,
    wallet: string,
    fee?: number,
    feeTxHash?: string | null,
    feeNetwork?: string | null
  ) => {
    const db = getDB();
    const user = sqliteDB.getUserById(userId);
    if (!user) throw new Error("User not found");
    const sysSettings = sqliteDB.getSystemSettings();

    if (!sysSettings.withdrawals_enabled) {
      throw new Error("Withdrawals are currently paused by the administrator. Please check back later.");
    }

    const amount = Number(user.balance_usdt.toFixed(2));
    const minWithdraw = sysSettings.min_withdraw || 15.0;
    const effectiveFee = fee !== undefined ? fee : (sysSettings.withdraw_fee || 0.0);

    if (amount < minWithdraw) {
      throw new Error(`Minimum withdrawal amount is ${minWithdraw.toFixed(2)} USDT`);
    }

    if (effectiveFee > 0) {
      if (!feeTxHash || !String(feeTxHash).trim()) {
        throw new Error(`Please pay the $${effectiveFee.toFixed(2)} verification fee via your connected wallet before submitting.`);
      }
      const cleanFeeHash = String(feeTxHash).trim();
      const dupWd = db.prepare("SELECT id FROM withdrawals WHERE fee_tx_hash = ?").get(cleanFeeHash);
      const dupNft = db.prepare("SELECT id FROM nft_orders WHERE tx_hash = ?").get(cleanFeeHash);
      if (dupWd || dupNft) {
        throw new Error("This payment transaction has already been used.");
      }
    }

    // Because user paid verification fee upfront when effectiveFee > 0, they receive 100% of their balance
    const sendAmount = effectiveFee > 0 ? amount : Math.max(0, Number((amount - effectiveFee).toFixed(2)));
    const wdId = `wd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    db.prepare("UPDATE users SET balance_usdt = 0.00 WHERE id = ?").run(userId);

    db.prepare(`
      INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, fee_paid_usdt, fee_tx_hash, fee_network, created_at)
      VALUES (?, ?, ?, ?, ?, 'processing', ?, ?, ?, ?)
    `).run(wdId, userId, amount, sendAmount, wallet, effectiveFee, feeTxHash || null, feeNetwork || null, nowIso);

    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(txId, userId, "withdrawal_debit", -amount, `Withdrawal to ${wallet.substring(0, 8)}...`, nowIso);

    syncWithdrawalToSupabase({
      id: wdId,
      user_id: userId,
      amount_usdt: amount,
      send_usdt: sendAmount,
      wallet_address: wallet,
      status: "processing",
      fee_paid_usdt: effectiveFee,
      fee_tx_hash: feeTxHash || null,
      fee_network: feeNetwork || null,
    });
    syncTransactionToSupabase({ id: txId, user_id: userId, type: "withdrawal_debit", amount_usdt: -amount, description: `Withdrawal to ${wallet.substring(0, 8)}...` });
    const u = sqliteDB.getUserById(userId);
    if (u) syncUserToSupabase(u);

    return {
      withdrawal_id: wdId,
      amount,
      sendAmount,
      wallet,
      fee_paid_usdt: effectiveFee,
      fee_tx_hash: feeTxHash || null,
      status: "processing",
    };
  },

  getUserWithdrawals: (userId: number) => {
    const db = getDB();
    const rows = db.prepare("SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").all(userId) as any[];
    return rows.map((w) => ({
      id: w.id,
      user_id: w.user_id,
      amount_usdt: w.amount_usdt,
      send_usdt: w.send_usdt,
      wallet: w.wallet_address || w.wallet || "",
      wallet_address: w.wallet_address || w.wallet || "",
      status: w.status,
      tx_hash: w.tx_hash,
      fee_paid_usdt: w.fee_paid_usdt || 0,
      fee_tx_hash: w.fee_tx_hash || null,
      fee_network: w.fee_network || null,
      created_at: w.created_at,
    }));
  },

  // === ADMIN PANEL OPERATIONS ===
  getAdminStats: () => {
    const db = getDB();
    const userRow = db.prepare("SELECT COUNT(*) as total_users, COALESCE(SUM(balance_usdt), 0) as total_balance FROM users").get() as any;
    const wdRow = db.prepare(`
      SELECT 
        COUNT(*) as total_withdrawals,
        COALESCE(SUM(amount_usdt), 0) as total_withdraw_amount,
        COALESCE(SUM(CASE WHEN status IN ('processing', 'pending') THEN 1 ELSE 0 END), 0) as pending_withdrawals,
        COALESCE(SUM(CASE WHEN status IN ('processing', 'pending') THEN amount_usdt ELSE 0 END), 0) as pending_withdraw_amount,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount_usdt ELSE 0 END), 0) as paid_withdraw_amount
      FROM withdrawals
    `).get() as any;
    const refCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE referred_by_id IS NOT NULL").get() as any)?.count || 0;
    const taskDoneCount = (db.prepare("SELECT COUNT(*) as count FROM user_tasks WHERE state = 'done'").get() as any)?.count || 0;
    const todayStr = new Date().toISOString().split("T")[0];
    const activeToday = (db.prepare("SELECT COUNT(*) as count FROM users WHERE last_checkin_date = ? OR date(last_active_at) = date('now')").get(todayStr) as any)?.count || 0;
    const topCountries = db.prepare("SELECT code, name, members, points FROM countries ORDER BY points DESC, members DESC LIMIT 6").all() as any[];

    return {
      total_users: userRow?.total_users || 0,
      total_balance: Number((userRow?.total_balance || 0).toFixed(2)),
      total_withdrawals: wdRow?.total_withdrawals || 0,
      total_withdraw_amount: Number((wdRow?.total_withdraw_amount || 0).toFixed(2)),
      pending_withdrawals: wdRow?.pending_withdrawals || 0,
      pending_withdraw_amount: Number((wdRow?.pending_withdraw_amount || 0).toFixed(2)),
      paid_withdraw_amount: Number((wdRow?.paid_withdraw_amount || 0).toFixed(2)),
      total_referrals: refCount,
      total_tasks_completed: taskDoneCount,
      active_today: activeToday,
      top_countries: topCountries,
      streak_config: sqliteDB.getStreakConfig(),
      settings: sqliteDB.getSystemSettings(),
    };
  },

  getTaskById: (id: number) => {
    const db = getDB();
    return db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
  },

  getTasks: () => {
    const db = getDB();
    return db.prepare("SELECT * FROM tasks ORDER BY id ASC").all() as any[];
  },

  adminGetAllTasks: () => {
    const db = getDB();
    return db.prepare("SELECT * FROM tasks ORDER BY id ASC").all();
  },

  adminCreateTask: (task: {
    title: string;
    category?: string;
    reward_usdt: number;
    reward_points?: number;
    mode?: string;
    url?: string;
    description?: string;
    max_ads?: number;
    total_links?: number;
  }) => {
    const db = getDB();
    const nextId = ((db.prepare("SELECT MAX(id) as max_id FROM tasks").get() as any)?.max_id || 100) + 1;
    db.prepare(`
      INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      nextId,
      task.title,
      task.category || "daily",
      Number(task.reward_usdt) || 0.10,
      Number(task.reward_points) || 5,
      task.mode || "link",
      task.url || null,
      task.description || "",
      Number(task.max_ads) || 5,
      Number(task.total_links) || 1
    );
    const createdTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(nextId);
    syncTaskToSupabase(createdTask);
    return createdTask;
  },

  adminUpdateTask: (id: number, task: Partial<{
    title: string;
    category: string;
    reward_usdt: number;
    reward_points: number;
    mode: string;
    url: string;
    description: string;
    max_ads: number;
    total_links: number;
    is_active: number;
  }>) => {
    const db = getDB();
    const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!existing) throw new Error("Task not found");
    db.prepare(`
      UPDATE tasks SET 
        title = ?, category = ?, reward_usdt = ?, reward_points = ?, mode = ?, url = ?, description = ?, max_ads = ?, total_links = ?, is_active = ?
      WHERE id = ?
    `).run(
      task.title ?? existing.title,
      task.category ?? existing.category,
      task.reward_usdt !== undefined ? Number(task.reward_usdt) : existing.reward_usdt,
      task.reward_points !== undefined ? Number(task.reward_points) : existing.reward_points,
      task.mode ?? existing.mode,
      task.url !== undefined ? task.url : existing.url,
      task.description !== undefined ? task.description : existing.description,
      task.max_ads !== undefined ? Number(task.max_ads) : existing.max_ads,
      task.total_links !== undefined ? Number(task.total_links) : existing.total_links,
      task.is_active !== undefined ? Number(task.is_active) : (existing.is_active !== undefined ? existing.is_active : 1),
      id
    );
    const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
    syncTaskToSupabase(updatedTask);
    return updatedTask;
  },

  adminToggleTaskActive: (id: number, isActive: number) => {
    const db = getDB();
    const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!existing) throw new Error("Task not found");
    db.prepare("UPDATE tasks SET is_active = ? WHERE id = ?").run(isActive ? 1 : 0, id);
    const toggledTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
    syncTaskToSupabase(toggledTask);
    return toggledTask;
  },

  adminDeleteTask: (id: number) => {
    const db = getDB();
    const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!existing) return true;
    if (existing.is_system === 1 || [103, 104, 105, 106].includes(id) || ["guild", "ad", "popup"].includes(existing.mode)) {
      throw new Error("Core in-app tasks cannot be deleted. You can disable or edit them instead.");
    }
    db.prepare("DELETE FROM user_tasks WHERE task_id = ?").run(id);
    db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
    deleteTaskFromSupabase(id);
    return true;
  },

  adminGetAllWithdrawals: (statusFilter?: string) => {
    const db = getDB();
    let query = `
      SELECT w.*, u.username, u.first_name, u.last_name, u.telegram_id
      FROM withdrawals w
      LEFT JOIN users u ON w.user_id = u.id
    `;
    if (statusFilter && statusFilter !== "all") {
      query += " WHERE w.status = ? ORDER BY w.created_at DESC LIMIT 100";
      return db.prepare(query).all(statusFilter);
    }
    query += " ORDER BY w.created_at DESC LIMIT 100";
    return db.prepare(query).all();
  },

  adminUpdateWithdrawal: (id: string, action: "approve" | "reject" | "update_tx", txHash?: string) => {
    const db = getDB();
    const wd = db.prepare("SELECT * FROM withdrawals WHERE id = ?").get(id) as any;
    if (!wd) throw new Error("Withdrawal not found");

    if (action === "update_tx") {
      const finalHash = txHash?.trim();
      if (!finalHash) throw new Error("Transaction hash or link is required");
      db.prepare("UPDATE withdrawals SET tx_hash = ? WHERE id = ?").run(finalHash, id);
      const updatedWd = db.prepare("SELECT * FROM withdrawals WHERE id = ?").get(id) as any;
      if (updatedWd) syncWithdrawalToSupabase(updatedWd);
      return { success: true, tx_hash: finalHash };
    }

    if (wd.status === "completed" || wd.status === "rejected") {
      throw new Error(`Withdrawal already ${wd.status}`);
    }

    if (action === "approve") {
      const finalHash = txHash?.trim() || `0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;
      db.prepare("UPDATE withdrawals SET status = 'completed', tx_hash = ? WHERE id = ?").run(finalHash, id);
      const updatedWd = db.prepare("SELECT * FROM withdrawals WHERE id = ?").get(id) as any;
      if (updatedWd) syncWithdrawalToSupabase(updatedWd);
      return { success: true, status: "completed", tx_hash: finalHash };
    } else {
      // Refund to user
      db.prepare("UPDATE withdrawals SET status = 'rejected' WHERE id = ?").run(id);
      db.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2) WHERE id = ?").run(wd.amount_usdt, wd.user_id);
      const txId = `tx_${Date.now()}_refund`;
      db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'withdrawal_refund', ?, 'Withdrawal rejected & refunded')")
        .run(txId, wd.user_id, wd.amount_usdt);

      const updatedWd = db.prepare("SELECT * FROM withdrawals WHERE id = ?").get(id) as any;
      if (updatedWd) syncWithdrawalToSupabase(updatedWd);
      const u = sqliteDB.getUserById(wd.user_id);
      if (u) syncUserToSupabase(u);
      syncTransactionToSupabase({ id: txId, user_id: wd.user_id, type: "withdrawal_refund", amount_usdt: wd.amount_usdt, description: "Withdrawal rejected & refunded" });

      return { success: true, status: "rejected", refunded: wd.amount_usdt };
    }
  },

  adminGetAllUsers: (search?: string) => {
    const db = getDB();
    let query = `
      SELECT u.id, u.telegram_id, u.username, u.first_name, u.last_name, u.balance_usdt,
             u.country_code, u.country_name, u.streak, u.created_at, u.last_active_at,
             (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) as referral_count
      FROM users u
    `;
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query += " WHERE u.telegram_id LIKE ? OR u.username LIKE ? OR u.first_name LIKE ? ORDER BY u.id DESC LIMIT 50";
      return db.prepare(query).all(term, term, term);
    }
    query += " ORDER BY u.id DESC LIMIT 50";
    return db.prepare(query).all();
  },

  adminAdjustUserBalance: (userId: number, amount: number, reason?: string) => {
    const db = getDB();
    db.prepare("UPDATE users SET balance_usdt = ROUND(balance_usdt + ?, 2) WHERE id = ?").run(amount, userId);
    const txId = `tx_${Date.now()}_adj`;
    db.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'admin_adjustment', ?, ?)")
      .run(txId, userId, amount, reason || "Admin Balance Adjustment");

    syncTransactionToSupabase({ id: txId, user_id: userId, type: "admin_adjustment", amount_usdt: amount, description: reason || "Admin Balance Adjustment" });
    const u = sqliteDB.getUserById(userId);
    if (u) syncUserToSupabase(u);

    return db.prepare("SELECT id, telegram_id, username, balance_usdt FROM users WHERE id = ?").get(userId);
  },

  adminGetBroadcastList: () => {
    const db = getDB();
    return db.prepare("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL").all() as { telegram_id: string }[];
  },

  // Admins & Team Management
  adminGetAllAdmins: () => {
    const db = getDB();
    return db.prepare(`
      SELECT * FROM admins
      ORDER BY CASE WHEN role = 'master' THEN 0 WHEN role = 'admin' THEN 1 ELSE 2 END, id ASC
    `).all() as any[];
  },

  adminAddAdmin: (data: { telegramId: string; role?: string; displayName?: string; addedBy?: string }) => {
    const db = getDB();
    const cleanTgId = String(data.telegramId).trim().replace(/[^\d]/g, "");
    if (!cleanTgId) {
      throw new Error("Invalid Telegram ID: must contain numbers only");
    }

    const role = data.role === "subadmin" ? "subadmin" : "admin";
    let displayName = data.displayName?.trim() || "";
    let username = "";

    // Check if user exists in users table to enrich data
    const existingUser = db.prepare("SELECT username, first_name, last_name FROM users WHERE telegram_id = ?").get(cleanTgId) as any;
    if (existingUser) {
      username = existingUser.username || "";
      if (!displayName) {
        displayName = `${existingUser.first_name || ""} ${existingUser.last_name || ""}`.trim() || username;
      }
    }
    if (!displayName) {
      displayName = `Admin ${cleanTgId}`;
    }

    const existingAdmin = db.prepare("SELECT id, role FROM admins WHERE telegram_id = ?").get(cleanTgId) as any;
    if (existingAdmin) {
      if (existingAdmin.role === "master" || MASTER_ADMIN_TELEGRAM_IDS.includes(cleanTgId)) {
        throw new Error("Cannot modify Master Admin defined by code");
      }
      db.prepare(`
        UPDATE admins
        SET role = ?, display_name = ?, username = COALESCE(NULLIF(?, ''), username), added_by = ?
        WHERE id = ?
      `).run(role, displayName, username, data.addedBy || "master", existingAdmin.id);
      const updated = db.prepare("SELECT * FROM admins WHERE id = ?").get(existingAdmin.id);
      syncAdminToSupabase(updated);
      return updated;
    }

    const res = db.prepare(`
      INSERT INTO admins (telegram_id, username, display_name, role, added_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(cleanTgId, username, displayName, role, data.addedBy || "master");

    const created = db.prepare("SELECT * FROM admins WHERE id = ?").get(res.lastInsertRowid);
    syncAdminToSupabase(created);
    return created;
  },

  adminUpdateAdminRole: (id: number, role: string) => {
    const db = getDB();
    const admin = db.prepare("SELECT * FROM admins WHERE id = ?").get(id) as any;
    if (!admin) throw new Error("Admin not found");
    if (admin.role === "master" || MASTER_ADMIN_TELEGRAM_IDS.includes(admin.telegram_id)) {
      throw new Error("Cannot modify Master Admin defined by code");
    }
    const newRole = role === "subadmin" ? "subadmin" : "admin";
    db.prepare("UPDATE admins SET role = ? WHERE id = ?").run(newRole, id);
    const updated = db.prepare("SELECT * FROM admins WHERE id = ?").get(id);
    syncAdminToSupabase(updated);
    return updated;
  },

  adminDeleteAdmin: (id: number) => {
    const db = getDB();
    const admin = db.prepare("SELECT * FROM admins WHERE id = ?").get(id) as any;
    if (!admin) throw new Error("Admin not found");
    if (admin.role === "master" || MASTER_ADMIN_TELEGRAM_IDS.includes(admin.telegram_id)) {
      throw new Error("Cannot delete Master Admin defined by code");
    }
    deleteAdminFromSupabase(admin.telegram_id);
    db.prepare("DELETE FROM admins WHERE id = ?").run(id);
    return { id, deleted: true };
  },

  getAllTelegramIds: (): string[] => {
    const db = getDB();
    const rows = db.prepare("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL").all() as any[];
    return rows.map((r) => String(r.telegram_id)).filter(Boolean);
  },

  getMasterAdminIds: (): string[] => {
    return MASTER_ADMIN_TELEGRAM_IDS;
  },

  // === WALLET & NFT PROGRAM OPERATIONS ===
  updateUserWallet: (userId: number, network: "ton" | "evm", address: string | null) => {
    const db = getDB();
    const col = network === "ton" ? "ton_wallet" : "evm_wallet";
    db.prepare(`UPDATE users SET ${col} = ? WHERE id = ?`).run(address ? address.trim() : null, userId);
    const updated = sqliteDB.getUserById(userId);
    if (updated) syncUserToSupabase(updated);
    return updated;
  },

  getNfts: (includeInactive = false) => {
    const db = getDB();
    if (includeInactive) {
      return db.prepare("SELECT * FROM nfts ORDER BY id ASC").all();
    }
    return db.prepare("SELECT * FROM nfts WHERE is_active = 1 ORDER BY id ASC").all();
  },

  getNftById: (id: number) => {
    const db = getDB();
    return db.prepare("SELECT * FROM nfts WHERE id = ?").get(id) as any;
  },

  createNft: (nft: {
    title: string;
    description?: string;
    image_url: string;
    price_ton: number;
    price_usdt: number;
    rarity?: string;
    max_supply?: number;
  }) => {
    const db = getDB();
    const res = db.prepare(`
      INSERT INTO nfts (title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)
    `).run(
      nft.title.trim(),
      (nft.description || "").trim(),
      nft.image_url.trim(),
      Math.max(0.01, Number(nft.price_ton) || 1.0),
      Math.max(0.1, Number(nft.price_usdt) || 5.0),
      nft.rarity || "Rare",
      Math.max(0, Number(nft.max_supply) || 100)
    );
    const created = sqliteDB.getNftById(Number(res.lastInsertRowid));
    if (created) syncNftToSupabase(created);
    return created;
  },

  updateNft: (id: number, updates: {
    title?: string;
    description?: string;
    image_url?: string;
    price_ton?: number;
    price_usdt?: number;
    rarity?: string;
    max_supply?: number;
    is_active?: number;
  }) => {
    const db = getDB();
    const existing = sqliteDB.getNftById(id);
    if (!existing) throw new Error("NFT not found");

    db.prepare(`
      UPDATE nfts SET
        title = ?,
        description = ?,
        image_url = ?,
        price_ton = ?,
        price_usdt = ?,
        rarity = ?,
        max_supply = ?,
        is_active = ?
      WHERE id = ?
    `).run(
      updates.title !== undefined ? updates.title.trim() : existing.title,
      updates.description !== undefined ? updates.description.trim() : existing.description,
      updates.image_url !== undefined ? updates.image_url.trim() : existing.image_url,
      updates.price_ton !== undefined ? Math.max(0.01, Number(updates.price_ton)) : existing.price_ton,
      updates.price_usdt !== undefined ? Math.max(0.1, Number(updates.price_usdt)) : existing.price_usdt,
      updates.rarity !== undefined ? updates.rarity : existing.rarity,
      updates.max_supply !== undefined ? Math.max(0, Number(updates.max_supply)) : existing.max_supply,
      updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active,
      id
    );
    const updated = sqliteDB.getNftById(id);
    if (updated) syncNftToSupabase(updated);
    return updated;
  },

  deleteNft: (id: number) => {
    const db = getDB();
    deleteNftFromSupabase(id);
    db.prepare("DELETE FROM nfts WHERE id = ?").run(id);
    return { deleted: true, id };
  },

  getUserNfts: (userId: number) => {
    const db = getDB();
    return db.prepare(`
      SELECT un.*, n.title, n.description, n.image_url, n.rarity
      FROM user_nfts un
      JOIN nfts n ON un.nft_id = n.id
      WHERE un.user_id = ?
      ORDER BY un.purchased_at DESC
    `).all(userId);
  },

  getAllNftOwners: (currentUserId?: number) => {
    const db = getDB();
    const rows = db.prepare(`
      SELECT 
        u.id as user_id,
        u.username,
        u.first_name,
        u.last_name,
        u.country_code,
        COUNT(un.id) as nft_count,
        COALESCE(SUM(CASE WHEN un.currency = 'USDT' THEN un.purchase_price ELSE un.purchase_price * COALESCE((SELECT ton_price_usd FROM system_settings WHERE id = 1), 5.0) END), 0) as total_spent_usdt
      FROM user_nfts un
      JOIN users u ON un.user_id = u.id
      GROUP BY u.id
      ORDER BY nft_count DESC, total_spent_usdt DESC
      LIMIT 50
    `).all() as any[];

    const getOwnedList = db.prepare(`
      SELECT n.id, n.title, n.image_url, n.rarity
      FROM user_nfts un
      JOIN nfts n ON un.nft_id = n.id
      WHERE un.user_id = ?
      ORDER BY un.purchased_at DESC
    `);

    return rows.map((r) => ({
      user_id: r.user_id,
      name: `${r.first_name || ""} ${r.last_name || ""}`.trim() || (r.username ? `@${r.username}` : `User #${r.user_id}`),
      username: r.username || null,
      country_code: r.country_code || null,
      nft_count: Number(r.nft_count) || 0,
      total_spent_usdt: Number(Number(r.total_spent_usdt || 0).toFixed(2)),
      nfts: getOwnedList.all(r.user_id) as any[],
      is_me: currentUserId ? Number(r.user_id) === Number(currentUserId) : false,
    }));
  },

  createNftOrder: (
    userId: number,
    nftId: number,
    currency: "TON" | "USDT",
    network: "ton" | "bsc",
    walletAddress: string
  ) => {
    const db = getDB();
    const nft = sqliteDB.getNftById(nftId);
    if (!nft || nft.is_active === 0) throw new Error("NFT is not available for purchase");
    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      throw new Error("This NFT collection is sold out!");
    }

    const amount = currency === "USDT" ? Number(nft.price_usdt) : Number(nft.price_ton);
    const orderId = `nftord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO nft_orders (id, user_id, nft_id, amount, currency, network, wallet_address, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(orderId, userId, nftId, amount, currency, network, walletAddress || null, nowIso);

    const order = db.prepare("SELECT * FROM nft_orders WHERE id = ?").get(orderId) as any;
    syncNftOrderToSupabase(order);
    return { order, nft };
  },

  completeNftOrder: (
    userId: number,
    orderId: string,
    txHash: string,
    walletAddress: string,
    network: "ton" | "bsc"
  ) => {
    const db = getDB();
    const cleanHash = String(txHash || "").trim();
    if (!cleanHash) throw new Error("Transaction hash / BOC is required to verify payment");

    const order = db.prepare("SELECT * FROM nft_orders WHERE id = ?").get(orderId) as any;
    if (!order) throw new Error("Order not found");
    if (Number(order.user_id) !== Number(userId)) {
      throw new Error("Unauthorized: Order does not belong to this Telegram account");
    }
    if (order.status === "completed") {
      throw new Error("This order has already been completed");
    }

    // Replay-attack protection across both NFT orders and withdrawal fees
    const dupNft = db.prepare("SELECT id FROM nft_orders WHERE tx_hash = ? AND id != ?").get(cleanHash, orderId);
    const dupWd = db.prepare("SELECT id FROM withdrawals WHERE fee_tx_hash = ?").get(cleanHash);
    if (dupNft || dupWd) {
      throw new Error("Duplicate transaction hash detected. Payment rejected.");
    }

    const nft = sqliteDB.getNftById(Number(order.nft_id));
    if (!nft) throw new Error("NFT not found");
    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      throw new Error("Sold out before confirmation completed");
    }

    const nowIso = new Date().toISOString();

    db.prepare(`
      UPDATE nft_orders
      SET status = 'completed', tx_hash = ?, wallet_address = ?, network = ?, completed_at = ?
      WHERE id = ?
    `).run(cleanHash, walletAddress, network, nowIso, orderId);

    db.prepare(`
      INSERT INTO user_nfts (user_id, nft_id, order_id, purchase_price, currency, network, tx_hash, wallet_address, purchased_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, nft.id, orderId, order.amount, order.currency, network, cleanHash, walletAddress, nowIso);

    db.prepare(`UPDATE nfts SET minted_count = minted_count + 1 WHERE id = ?`).run(nft.id);

    // Sync all updates to Supabase
    const updatedOrder = db.prepare("SELECT * FROM nft_orders WHERE id = ?").get(orderId) as any;
    const updatedNft = sqliteDB.getNftById(nft.id);
    const createdUserNft = db.prepare("SELECT * FROM user_nfts WHERE order_id = ?").get(orderId) as any;
    syncNftOrderToSupabase(updatedOrder);
    syncNftToSupabase(updatedNft);
    syncUserNftToSupabase(createdUserNft);

    // Save user's connected wallet if not yet saved
    sqliteDB.updateUserWallet(userId, network === "ton" ? "ton" : "evm", walletAddress);

    return { order: updatedOrder, nft: updatedNft, userNft: createdUserNft };
  },

  getAllNftOrders: () => {
    const db = getDB();
    return db.prepare(`
      SELECT o.*, n.title as nft_title, n.image_url, n.rarity, u.telegram_id, u.username, u.first_name
      FROM nft_orders o
      JOIN nfts n ON o.nft_id = n.id
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 100
    `).all();
  },
};

// Master Admin Telegram IDs dynamically and strictly read from environment ONLY
const rawEnvAdmins = process.env.ADMIN_TELEGRAM_IDS
  ? process.env.ADMIN_TELEGRAM_IDS.split(",").map((s) => s.trim()).filter(Boolean)
  : [];
export const MASTER_ADMIN_TELEGRAM_IDS = rawEnvAdmins;

// Backward compatible alias
export const ADMIN_TELEGRAM_IDS = MASTER_ADMIN_TELEGRAM_IDS;

export function isMasterAdmin(telegramId: number | string | null | undefined): boolean {
  if (!telegramId || MASTER_ADMIN_TELEGRAM_IDS.length === 0) return false;
  return MASTER_ADMIN_TELEGRAM_IDS.includes(String(telegramId).trim());
}

export function isAdminTelegramId(telegramId: number | string | null | undefined): boolean {
  if (!telegramId) return false;
  const clean = String(telegramId).trim();
  if (MASTER_ADMIN_TELEGRAM_IDS.length > 0 && MASTER_ADMIN_TELEGRAM_IDS.includes(clean)) return true;
  try {
    const db = getDB();
    const row = db.prepare("SELECT id FROM admins WHERE telegram_id = ?").get(clean);
    return !!row;
  } catch {
    return false;
  }
}
