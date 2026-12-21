import { Pool } from "pg";
import dns from "node:dns";
import crypto from "crypto";
import { sendTelegramMessage } from "@/lib/telegram";
import { WORLD_COUNTRIES } from "../data/worldCountries";
import { getModeratorForRank } from "./guildModerators";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch { }

let poolInstance: Pool | null = null;
let schemaPromise: Promise<void> | null = null;

export function getSupabasePool(): Pool {
  const connString = process.env.DATABASE_URL;
  if (!connString) {
    throw new Error("FATAL: DATABASE_URL is missing. Application connects strictly to Supabase (no local database).");
  }

  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: connString,
      ssl: { rejectUnauthorized: false },
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    poolInstance.on("error", (err) => {
      console.warn("[SUPABASE POOL WARNING]", err.message);
    });
  }
  return poolInstance;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = initSchema().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

async function initSchema(): Promise<void> {
  const pool = getSupabasePool();
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGSERIAL PRIMARY KEY,
        telegram_id TEXT UNIQUE NOT NULL,
        username TEXT,
        first_name TEXT,
        last_name TEXT,
        auth_token TEXT UNIQUE NOT NULL,
        balance_usdt NUMERIC(12, 2) DEFAULT 2.00,
        country_code TEXT DEFAULT NULL,
        country_name TEXT DEFAULT NULL,
        country_rank INT DEFAULT 1,
        country_points INT DEFAULT 0,
        streak INT DEFAULT 0,
        completed_days INT DEFAULT 0,
        last_checkin_date TEXT DEFAULT NULL,
        referral_code TEXT UNIQUE NOT NULL,
        referred_by_id BIGINT REFERENCES users(id),
        referral_reward_paid INT DEFAULT 0,
        ton_wallet TEXT DEFAULT NULL,
        evm_wallet TEXT DEFAULT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        last_active_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS countries (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        members INT DEFAULT 0,
        points INT DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id INT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        reward_usdt NUMERIC(10, 2) NOT NULL,
        reward_points INT DEFAULT 5,
        mode TEXT NOT NULL,
        url TEXT,
        description TEXT,
        max_ads INT DEFAULT 5,
        total_links INT DEFAULT 1,
        is_system INT DEFAULT 0,
        is_active INT DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS user_tasks (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        state TEXT DEFAULT 'available',
        ads_done INT DEFAULT 0,
        links_done INT DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, task_id)
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        amount_usdt NUMERIC(12, 2) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS withdrawals (
        id TEXT PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount_usdt NUMERIC(12, 2) NOT NULL,
        send_usdt NUMERIC(12, 2) NOT NULL,
        wallet_address TEXT NOT NULL,
        status TEXT DEFAULT 'processing',
        tx_hash TEXT DEFAULT NULL,
        fee_paid_usdt NUMERIC(12, 2) DEFAULT 0,
        fee_tx_hash TEXT DEFAULT NULL,
        fee_network TEXT DEFAULT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS streak_config (
        id INT PRIMARY KEY,
        daily_reward_usdt NUMERIC(10, 2) DEFAULT 0.20,
        day7_reward_usdt NUMERIC(10, 2) DEFAULT 2.00,
        reward_points INT DEFAULT 5,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS system_settings (
        id INT PRIMARY KEY,
        welcome_bonus_usdt NUMERIC(10, 2) DEFAULT 2.00,
        referral_reward_usdt NUMERIC(10, 2) DEFAULT 0.50,
        min_withdraw_usdt NUMERIC(10, 2) DEFAULT 15.00,
        withdraw_fee_usdt NUMERIC(10, 2) DEFAULT 0.50,
        prize_pool_usdt NUMERIC(12, 2) DEFAULT 50000.00,
        withdrawals_enabled INT DEFAULT 1,
        admin_ton_wallet TEXT DEFAULT NULL,
        admin_evm_wallet TEXT DEFAULT NULL,
        ton_price_usd NUMERIC(10, 4) DEFAULT 5.00,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS admins (
        id BIGSERIAL PRIMARY KEY,
        telegram_id TEXT UNIQUE NOT NULL,
        username TEXT,
        display_name TEXT,
        role TEXT NOT NULL DEFAULT 'admin',
        added_by TEXT DEFAULT 'code',
        can_manage_tasks INT DEFAULT 1,
        can_manage_withdrawals INT DEFAULT 1,
        can_manage_users INT DEFAULT 1,
        can_broadcast INT DEFAULT 1,
        can_manage_streak INT DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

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

      CREATE TABLE IF NOT EXISTS promo_codes (
        id BIGSERIAL PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        reward_usdt NUMERIC(12, 2) NOT NULL DEFAULT 0.50,
        reward_points INT NOT NULL DEFAULT 0,
        max_claims INT NOT NULL DEFAULT 50,
        used_count INT NOT NULL DEFAULT 0,
        is_active INT NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS promo_claims (
        id BIGSERIAL PRIMARY KEY,
        promo_id BIGINT NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        claimed_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(promo_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS processed_telegram_updates (
        update_id BIGINT PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS guild_messages (
        id BIGSERIAL PRIMARY KEY,
        country_code TEXT NOT NULL,
        user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        sender_name TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_guild_messages_country ON guild_messages(country_code, id DESC);

      CREATE TABLE IF NOT EXISTS used_ad_tokens (
        nonce TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      ALTER TABLE guild_messages ALTER COLUMN user_id DROP NOT NULL;
      ALTER TABLE guild_messages ADD COLUMN IF NOT EXISTS is_mod INT DEFAULT 0;
      ALTER TABLE guild_messages ADD COLUMN IF NOT EXISTS mod_handled INT DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_reward_paid INT DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS campaign_points INT DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned INT DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS ton_wallet TEXT DEFAULT NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS evm_wallet TEXT DEFAULT NULL;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_paid_usdt NUMERIC(12, 2) DEFAULT 0;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_tx_hash TEXT DEFAULT NULL;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_network TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS withdrawals_enabled INT DEFAULT 1;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS campaign_withdrawals_enabled INT DEFAULT 0;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS withdraw_window_ends_at BIGINT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_ton_wallet TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_evm_wallet TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS ton_price_usd NUMERIC(10, 4) DEFAULT 5.00;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS ton_withdraw_fee_usdt NUMERIC(10, 2) DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS withdraw_paused_message TEXT DEFAULT 'Withdrawals start from 20th December.';
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS adsgram_task_enabled INT DEFAULT 1;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS adsgram_task_block_id TEXT DEFAULT 'task-64636';
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS adsgram_task_reward_usdt NUMERIC(10, 2) DEFAULT 0.20;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS adsgram_task_reward_points INT DEFAULT 10;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS referral_reward_points INT DEFAULT 0;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS startup_notice_enabled INT DEFAULT 1;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS startup_notice_title TEXT DEFAULT '🎉 Big Withdrawal Announcement!';
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS startup_notice_body TEXT DEFAULT '🚀 Big Withdrawals are opening soon! Keep completing daily tasks, claiming your streak, and growing your Guild rank so your balance is ready when payouts go live. Keep an eye on our official channel for the exact launch date!';
      ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_system INT DEFAULT 0;
      ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_active INT DEFAULT 1;
      ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_mandatory INT DEFAULT NULL;
      UPDATE tasks SET is_mandatory = CASE WHEN id IN (107, 108, 109) AND mode = 'join' THEN 1 ELSE 0 END WHERE is_mandatory IS NULL;
      ALTER TABLE tasks ALTER COLUMN is_mandatory SET DEFAULT 0;
      UPDATE tasks SET max_ads = 10 WHERE mode IN ('ad', 'popup') AND (max_ads IS NULL OR max_ads = 0);
      ALTER TABLE tasks ALTER COLUMN max_ads SET DEFAULT 10;
    `);

    // Seed master admins from env if configured
    for (const masterAdminId of MASTER_ADMIN_TELEGRAM_IDS) {
      await client.query(
        `INSERT INTO admins (telegram_id, username, display_name, role, added_by)
         VALUES ($1, 'master_admin', 'Master Admin', 'master', 'env')
         ON CONFLICT (telegram_id) DO NOTHING`,
        [masterAdminId]
      );
    }

    // Seed default streak config
    await client.query(`
      INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points)
      VALUES (1, 0.20, 2.00, 5)
      ON CONFLICT (id) DO NOTHING
    `);

    // Seed default system settings
    await client.query(`
      INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, ton_price_usd)
      VALUES (1, 2.00, 0.50, 15.00, 0.00, 50000.00, 1, 5.00)
      ON CONFLICT (id) DO NOTHING
    `);

    // Seed world countries if missing
    const countryCntRes = await client.query("SELECT COUNT(*) as cnt FROM countries");
    if (Number(countryCntRes.rows[0]?.cnt || 0) < WORLD_COUNTRIES.length) {
      for (const c of WORLD_COUNTRIES) {
        await client.query(
          "INSERT INTO countries (code, name, members, points) VALUES ($1, $2, 0, 0) ON CONFLICT (code) DO NOTHING",
          [c.code, c.name]
        );
      }
    }

    // Seed initial tasks only if table is empty
    const taskCntRes = await client.query("SELECT COUNT(*) as cnt FROM tasks");
    if (Number(taskCntRes.rows[0]?.cnt || 0) === 0) {
      const initialTasks = [
        [101, "Follow Official Telegram Channel", "daily", 0.25, 5, "link", "https://t.me/ChristmasWalletBot", "Join our official media channel for updates", 0, 1, 0, 1, 0],
        [102, "Follow & Retweet on X", "daily", 0.30, 5, "link", "https://x.com", "Support us on X (Twitter)", 0, 1, 0, 1, 0],
        [103, "Watch Short Ads", "daily", 0.10, 5, "ad", null, "Watch short video ads to earn unlimited USDT", 0, 0, 1, 1, 0],
        [104, "Join Country Guild", "special", 0.50, 5, "guild", null, "Join a country guild to earn this reward", 0, 1, 1, 1, 0],
        [105, "Visit Sponsors", "partner", 0.20, 5, "popup", null, "Visit sponsor partner offer to earn rewards instantly", 0, 0, 1, 1, 0],
        [106, "Watch Video Ads", "daily", 0.20, 5, "ad", null, "Watch sponsored video ads to earn 0.20 USDT", 0, 0, 1, 1, 0],
        [107, "Join Official Airdrop Pro", "special", 0.50, 5, "join", "@officialAirdropPro", "Mandatory channel - join to access app & daily rewards", 0, 1, 1, 1, 1],
        [108, "Join Airdrop Disclaimer", "special", 0.50, 5, "join", "@AirdropDisclaimer", "Mandatory disclaimer channel - join to access app & daily rewards", 0, 1, 1, 1, 1],
        [109, "Join Airdrop Presents", "special", 0.50, 5, "join", "@Airdrop_Presents", "Mandatory announcements channel - join to access app & daily rewards", 0, 1, 1, 1, 1],
      ];
      for (const t of initialTasks) {
        await client.query(
          `INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active, is_mandatory)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           ON CONFLICT (id) DO NOTHING`,
          t
        );
      }
    }

    // Seed starter NFTs only if nfts table is empty
    const nftCntRes = await client.query("SELECT COUNT(*) as cnt FROM nfts");
    if (Number(nftCntRes.rows[0]?.cnt || 0) === 0) {
      await client.query(
        `INSERT INTO nfts (title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active)
         VALUES
         ('Santa Genesis Pass', 'Exclusive founding member NFT with priority rewards & guild prestige.', '/assets/gift_box_3d.webp', 0.5, 2.50, 'Legendary', 100, 0, 1),
         ('Golden Crown Crest', 'Royal Christmas Guild badge granting verified VIP holder status.', '/assets/country_crown.webp', 1.0, 5.00, 'Mythic', 50, 0, 1),
         ('Frosty Globe Relic', 'Limited winter edition collectible representing global guild unity.', '/assets/country_globe.webp', 0.3, 1.50, 'Rare', 250, 0, 1)`
      );
    }
  } finally {
    client.release();
  }
}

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
  campaign_points?: number;
  created_at: string;
  last_active_at: string;
}

function mapUserRow(u: any): UserRow {
  return {
    id: Number(u.id),
    telegram_id: String(u.telegram_id),
    username: u.username ?? null,
    first_name: u.first_name ?? null,
    last_name: u.last_name ?? null,
    auth_token: String(u.auth_token || ""),
    balance_usdt: Number(u.balance_usdt) || 0,
    country_code: u.country_code ?? null,
    country_name: u.country_name ?? null,
    country_rank: Number(u.country_rank) || 1,
    country_points: Number(u.country_points) || 0,
    streak: Number(u.streak) || 0,
    completed_days: Number(u.completed_days) || 0,
    last_checkin_date: u.last_checkin_date ?? null,
    referral_code: String(u.referral_code || ""),
    referred_by_id: u.referred_by_id ? Number(u.referred_by_id) : null,
    referral_reward_paid: Number(u.referral_reward_paid) || 0,
    ton_wallet: u.ton_wallet ?? null,
    evm_wallet: u.evm_wallet ?? null,
    campaign_points: Number(u.campaign_points) || 0,
    created_at: u.created_at ? new Date(u.created_at).toISOString() : new Date().toISOString(),
    last_active_at: u.last_active_at ? new Date(u.last_active_at).toISOString() : new Date().toISOString(),
  };
}

export const supabaseDB = {
  resetAllToZero: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    await pool.query(
      "UPDATE users SET balance_usdt = 2.00, country_code = NULL, country_name = NULL, country_rank = 1, country_points = 0, streak = 0, completed_days = 0, last_checkin_date = NULL"
    );
    await pool.query("UPDATE countries SET members = 0, points = 0");
    await pool.query("DELETE FROM transactions");
    await pool.query("DELETE FROM withdrawals");
    await pool.query("DELETE FROM user_tasks");

    const usersRes = await pool.query("SELECT id FROM users");
    for (const u of usersRes.rows) {
      const welcomeTxId = `tx_${Date.now()}_welcome_${u.id}`;
      await pool.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'task_reward', 2.00, 'Welcome Registration Bonus')",
        [welcomeTxId, Number(u.id)]
      );
    }
  },

  reconcileUserTaskRewards: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    try {
      const completedRes = await pool.query(
        `SELECT t.id, t.title, t.reward_usdt, t.reward_points
         FROM tasks t
         JOIN user_tasks ut ON t.id = ut.task_id
         WHERE ut.user_id = $1 AND ut.state = 'done'`,
        [userId]
      );
      if (completedRes.rows.length === 0) return;

      const txRes = await pool.query(
        "SELECT type, description FROM transactions WHERE user_id = $1 AND type = 'task_reward'",
        [userId]
      );
      const existingTitles = new Set(txRes.rows.map((r: any) => r.description));

      let addedUsdt = 0;
      let addedPoints = 0;

      for (const t of completedRes.rows) {
        if (!existingTitles.has(t.title)) {
          const rewardUsdt = Number(t.reward_usdt) || 0;
          const rewardPoints = Number(t.reward_points) || 0;
          if (rewardUsdt > 0) {
            const txId = `tx_${Date.now()}_task_${t.id}_${Math.random().toString(36).substring(2, 6)}`;
            await pool.query(
              "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'task_reward', $3, $4)",
              [txId, userId, rewardUsdt, t.title]
            );
            addedUsdt += rewardUsdt;
          }
          if (rewardPoints > 0) {
            addedPoints += rewardPoints;
          }
        }
      }

      if (addedUsdt > 0 || addedPoints > 0) {
        await pool.query(
          "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2), country_points = country_points + $2 WHERE id = $3",
          [addedUsdt, addedPoints, userId]
        );
      }
    } catch (err: any) {
      console.warn("[RECONCILE] Error reconciling user task rewards:", err?.message);
    }
  },

  authenticateOrRegister: async (
    telegramId: string,
    profile?: { username?: string; first_name?: string; last_name?: string; ref?: string }
  ) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanId = String(telegramId).trim();
    const sysSettings = await supabaseDB.getSystemSettings();
    const startingBonus = sysSettings.welcome_bonus_usdt;
    const refReward = sysSettings.referral_reward_usdt;

    const findRes = await pool.query("SELECT * FROM users WHERE telegram_id = $1", [cleanId]);
    let user: UserRow | null = findRes.rows[0] ? mapUserRow(findRes.rows[0]) : null;

    if (!user) {
      const authToken = crypto.randomBytes(32).toString("hex");
      const refCode = `ref_${cleanId}`;

      let referrerId: number | null = null;
      let referrerTgId: string | null = null;
      if (profile?.ref) {
        const cleanRef = String(profile.ref).replace("ref_", "").trim();
        const refRes = await pool.query(
          `SELECT * FROM users
           WHERE telegram_id = $1
              OR referral_code = $1
              OR referral_code = $2
              OR CAST(id AS TEXT) = $1
           LIMIT 1`,
          [cleanRef, `ref_${cleanRef}`]
        );
        if (refRes.rows[0] && String(refRes.rows[0].telegram_id) !== cleanId) {
          referrerId = Number(refRes.rows[0].id);
          referrerTgId = String(refRes.rows[0].telegram_id);
        }
      }

      const insRes = await pool.query(
        `INSERT INTO users (telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_points, referral_code, referred_by_id, referral_reward_paid)
         VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, 0)
         RETURNING *`,
        [
          cleanId,
          profile?.username || `user_${cleanId}`,
          profile?.first_name || "User",
          profile?.last_name || "",
          authToken,
          startingBonus,
          refCode,
          referrerId,
        ]
      );
      user = mapUserRow(insRes.rows[0]);

      if (referrerTgId) {
        const invitedName = profile?.first_name || (profile?.username ? `@${profile.username}` : `User #${cleanId}`);
        sendTelegramMessage(
          referrerTgId,
          `🔔 <b>New Referral Registered!</b>\n\n` +
          `User <b>${invitedName}</b> (@${profile?.username || cleanId}) joined using your invite link!\n\n` +
          `⏳ <b>Reward Status: Pending Channel Tasks</b>\n` +
          `To receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`
        ).catch(() => { });
      }

      const welcomeTxId = `tx_${Date.now()}_welcome_${cleanId}`;
      await pool.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'task_reward', $3, 'Welcome Registration Bonus')",
        [welcomeTxId, user.id, startingBonus]
      );
    } else {
      if (profile?.first_name || profile?.username) {
        await pool.query(
          `UPDATE users
           SET username = COALESCE($1, username),
               first_name = COALESCE($2, first_name),
               last_name = COALESCE($3, last_name),
               last_active_at = NOW()
           WHERE id = $4`,
          [profile.username || null, profile.first_name || null, profile.last_name || null, user.id]
        );
      } else {
        await pool.query("UPDATE users SET last_active_at = NOW() WHERE id = $1", [user.id]);
      }

      if (!user.referred_by_id && profile?.ref) {
        const cleanRef = String(profile.ref).replace("ref_", "").trim();
        const refRes = await pool.query(
          `SELECT * FROM users
           WHERE telegram_id = $1
              OR referral_code = $1
              OR referral_code = $2
              OR CAST(id AS TEXT) = $1
           LIMIT 1`,
          [cleanRef, `ref_${cleanRef}`]
        );
        if (refRes.rows[0] && String(refRes.rows[0].telegram_id) !== cleanId && Number(refRes.rows[0].id) !== user.id) {
          const refUser = mapUserRow(refRes.rows[0]);
          await pool.query("UPDATE users SET referred_by_id = $1, referral_reward_paid = 0 WHERE id = $2", [refUser.id, user.id]);
          user.referred_by_id = refUser.id;
          const invitedName = user.first_name || (user.username ? `@${user.username}` : `User #${cleanId}`);
          sendTelegramMessage(
            refUser.telegram_id,
            `🔔 <b>New Referral Registered!</b>\n\n` +
            `User <b>${invitedName}</b> (@${user.username || cleanId}) joined using your invite link!\n\n` +
            `⏳ <b>Reward Status: Pending Channel Tasks</b>\n` +
            `To receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`
          ).catch(() => { });
        }
      }

      const freshRes = await pool.query("SELECT * FROM users WHERE id = $1", [user.id]);
      user = mapUserRow(freshRes.rows[0]);
    }

    await supabaseDB.reconcileUserTaskRewards(user.id);

    // Ledger balance protection
    const txSumRes = await pool.query(
      `SELECT COALESCE(SUM(CASE WHEN type = 'withdrawal_debit' THEN -ABS(amount_usdt) ELSE amount_usdt END), 0) as total
       FROM transactions WHERE user_id = $1`,
      [user.id]
    );
    const ledgerBalance = Math.max(0, Math.round((Number(txSumRes.rows[0]?.total) || 0) * 100) / 100);
    if (ledgerBalance > Number(user.balance_usdt)) {
      await pool.query("UPDATE users SET balance_usdt = $1 WHERE id = $2", [ledgerBalance, user.id]);
      user.balance_usdt = ledgerBalance;
    }

    const sessionToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    await pool.query("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)", [sessionToken, user.id, expiresAt]);

    return { user, sessionToken };
  },

  getUserBySession: async (sessionToken: string): Promise<UserRow | null> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT u.*, s.expires_at FROM users u
       JOIN sessions s ON u.id = s.user_id
       WHERE s.token = $1`,
      [sessionToken]
    );
    const row = res.rows[0];
    if (!row) return null;
    if (row.expires_at) {
      const exp = new Date(row.expires_at).getTime();
      if (!isNaN(exp) && exp < Date.now()) return null;
    }
    return mapUserRow(row);
  },

  getUserById: async (userId: number): Promise<UserRow | null> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM users WHERE id = $1", [userId]);
    if (!res.rows[0]) return null;
    const user = mapUserRow(res.rows[0]);
    await supabaseDB.reconcileUserTaskRewards(user.id);
    const txSumRes = await pool.query(
      `SELECT COALESCE(SUM(CASE WHEN type = 'withdrawal_debit' THEN -ABS(amount_usdt) ELSE amount_usdt END), 0) as total
       FROM transactions WHERE user_id = $1`,
      [user.id]
    );
    const ledgerBalance = Math.max(0, Math.round((Number(txSumRes.rows[0]?.total) || 0) * 100) / 100);
    if (ledgerBalance > Number(user.balance_usdt)) {
      await pool.query("UPDATE users SET balance_usdt = $1 WHERE id = $2", [ledgerBalance, user.id]);
      user.balance_usdt = ledgerBalance;
    }
    return user;
  },

  getUserByTelegramId: async (telegramId: string): Promise<UserRow | null> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM users WHERE telegram_id = $1", [String(telegramId).trim()]);
    if (!res.rows[0]) return null;
    return mapUserRow(res.rows[0]);
  },

  syncUserBalance: async (userId: number, balance: number, streak?: number, completed_days?: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanBal = Number(Number(balance || 0).toFixed(2));
    if (streak !== undefined && completed_days !== undefined) {
      await pool.query("UPDATE users SET balance_usdt = $1, streak = $2, completed_days = $3 WHERE id = $4", [cleanBal, streak, completed_days, userId]);
    } else {
      await pool.query("UPDATE users SET balance_usdt = $1 WHERE id = $2", [cleanBal, userId]);
    }
  },

  getReferralStats: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const countRes = await pool.query("SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = $1", [userId]);
    const refCount = Number(countRes.rows[0]?.cnt || 0);
    const earnedRes = await pool.query(
      "SELECT COALESCE(SUM(amount_usdt), 0) as total FROM transactions WHERE user_id = $1 AND type = 'referral_reward'",
      [userId]
    );
    const pendingRes = await pool.query(
      "SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = $1 AND (referral_reward_paid = 0 OR referral_reward_paid IS NULL)",
      [userId]
    );
    return {
      referral_count: refCount,
      referral_earned: refCount === 0 ? 0 : Number(earnedRes.rows[0]?.total || 0),
      referral_pending: refCount === 0 ? 0 : Number(pendingRes.rows[0]?.cnt || 0),
    };
  },

  checkAndAwardReferralReward: async (userId: number): Promise<{ awarded: boolean; referrerTelegramId?: string; message?: string }> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const userRes = await pool.query("SELECT * FROM users WHERE id = $1", [userId]);
    const user = userRes.rows[0];
    if (!user || !user.referred_by_id || Number(user.referral_reward_paid) === 1) {
      return { awarded: false };
    }

    let channelRes = await pool.query(
      "SELECT id FROM tasks WHERE mode = 'join' AND is_mandatory = 1 AND (is_active IS NULL OR is_active = 1)"
    );
    if (channelRes.rows.length === 0) {
      channelRes = await pool.query(
        "SELECT id FROM tasks WHERE mode = 'join' AND (is_active IS NULL OR is_active = 1)"
      );
    }
    if (channelRes.rows.length === 0) return { awarded: false };

    const doneRes = await pool.query("SELECT task_id FROM user_tasks WHERE user_id = $1 AND state = 'done'", [userId]);
    const doneSet = new Set(doneRes.rows.map((r: any) => Number(r.task_id)));
    const allCompleted = channelRes.rows.every((t: any) => doneSet.has(Number(t.id)));
    if (!allCompleted) return { awarded: false };

    const refRes = await pool.query("SELECT * FROM users WHERE id = $1", [Number(user.referred_by_id)]);
    const referrer = refRes.rows[0];
    if (!referrer) return { awarded: false };

    // Atomic lock: only proceed if referral_reward_paid was 0/NULL (prevents double-credit race condition)
    const lockRes = await pool.query(
      "UPDATE users SET referral_reward_paid = 1 WHERE id = $1 AND (referral_reward_paid = 0 OR referral_reward_paid IS NULL) RETURNING id",
      [userId]
    );
    if (lockRes.rows.length === 0) return { awarded: false };

    const sysSettings = await supabaseDB.getSystemSettings();
    const rewardUsdt = sysSettings.referral_reward_usdt || 0.50;
    const referralPoints = Math.max(0, Number(sysSettings.referral_reward_points) || 0);
    await pool.query("UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2", [rewardUsdt, Number(referrer.id)]);
    if (referralPoints > 0) {
      await supabaseDB.addPoints(Number(referrer.id), referralPoints);
    }

    const txId = `tx_${Date.now()}_ref_${user.id}`;
    const userNameDisplay = user.username ? `@${user.username}` : (user.first_name || `User #${user.telegram_id}`);
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'referral_reward', $3, $4)",
      [txId, Number(referrer.id), rewardUsdt, `Referral reward for ${userNameDisplay} joining all channels`]
    );

    const ptsText = referralPoints > 0 ? ` &amp; <b>+${referralPoints} Guild Points</b>` : "";
    const botMessage =
      `🎉 <b>Referral Reward Credited!</b>\n\n` +
      `Your referral <b>${user.first_name || user.username || "User"}</b> (${userNameDisplay}) has joined all required Telegram channels!\n\n` +
      `💰 <b>+${rewardUsdt.toFixed(2)} USDT</b>${ptsText} ${referralPoints > 0 ? "have" : "has"} been added to your account! 🚀\n` +
      `Open your Mini App to check your updated balance${referralPoints > 0 ? " and guild rank" : ""}.`;

    await sendTelegramMessage(String(referrer.telegram_id), botMessage);

    return {
      awarded: true,
      referrerTelegramId: String(referrer.telegram_id),
      message: `Referral reward of ${rewardUsdt} USDT awarded to referrer ${referrer.telegram_id}`,
    };
  },

  getUserTasks: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT t.*,
        (CASE
          WHEN t.category != 'special' AND (t.mode = 'ad' OR t.mode = 'popup') THEN (
            CASE
              WHEN (
                SELECT COUNT(*) FROM transactions tx
                WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
                  AND tx.created_at > NOW() - INTERVAL '3 hours'
              ) >= COALESCE(NULLIF(t.max_ads, 0), CASE WHEN t.id = 106 THEN 2 ELSE 3 END)
              THEN 'cooldown'
              ELSE 'available'
            END
          )
          WHEN t.category = 'daily' AND t.mode IN ('join', 'link', 'social') THEN (
            CASE
              WHEN (COALESCE(ut.state, 'available') = 'done' AND DATE(ut.updated_at AT TIME ZONE 'UTC') = CURRENT_DATE)
                OR EXISTS (
                  SELECT 1 FROM transactions tx
                  WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
                    AND DATE(tx.created_at AT TIME ZONE 'UTC') = CURRENT_DATE
                )
              THEN 'done'
              ELSE 'available'
            END
          )
          WHEN COALESCE(ut.state, 'available') = 'done' THEN 'done'
          WHEN EXISTS (
            SELECT 1 FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
          ) THEN 'done'
          ELSE COALESCE(ut.state, 'available')
        END) as state,
        (CASE
          WHEN t.category != 'special' AND (t.mode = 'ad' OR t.mode = 'popup') THEN (
            CASE
              WHEN (
                SELECT COUNT(*) FROM transactions tx
                WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
                  AND tx.created_at > NOW() - INTERVAL '3 hours'
              ) >= COALESCE(NULLIF(t.max_ads, 0), CASE WHEN t.id = 106 THEN 2 ELSE 3 END)
              THEN 'cooldown'
              ELSE 'available'
            END
          )
          WHEN t.category = 'daily' AND t.mode IN ('join', 'link', 'social') THEN (
            CASE
              WHEN (COALESCE(ut.state, 'available') = 'done' AND DATE(ut.updated_at AT TIME ZONE 'UTC') = CURRENT_DATE)
                OR EXISTS (
                  SELECT 1 FROM transactions tx
                  WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
                    AND DATE(tx.created_at AT TIME ZONE 'UTC') = CURRENT_DATE
                )
              THEN 'done'
              ELSE 'available'
            END
          )
          WHEN COALESCE(ut.state, 'available') = 'done' THEN 'done'
          WHEN EXISTS (
            SELECT 1 FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
          ) THEN 'done'
          ELSE COALESCE(ut.state, 'available')
        END) as user_state,
        (CASE
          WHEN t.category != 'special' AND (t.mode = 'ad' OR t.mode = 'popup') THEN (
            SELECT COUNT(*)::INT FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
              AND tx.created_at > NOW() - INTERVAL '3 hours'
          )
          ELSE COALESCE(ut.ads_done, 0)
        END) as ads_done,
        (CASE
          WHEN t.category != 'special' AND (t.mode = 'ad' OR t.mode = 'popup') AND (
            SELECT COUNT(*) FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
              AND tx.created_at > NOW() - INTERVAL '3 hours'
          ) >= 1 THEN (
            SELECT GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((MIN(tx.created_at) + INTERVAL '3 hours') - NOW()))))::INT
            FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
              AND tx.created_at > NOW() - INTERVAL '3 hours'
          )
          ELSE 0
        END) as reset_in,
        COALESCE(ut.links_done, 0) as links_done
       FROM tasks t
       LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = $1
       WHERE (t.is_active IS NULL OR t.is_active = 1)
         AND (t.is_mandatory IS NULL OR t.is_mandatory = 0)
       ORDER BY t.id DESC`,
      [userId]
    );
    return res.rows.map((t: any) => ({
      ...t,
      id: Number(t.id),
      reward_usdt: Number(t.reward_usdt) || 0,
      reward_points: Number(t.reward_points) || 5,
      max_ads: (t.mode === "ad" || t.mode === "popup") ? (Number(t.max_ads) || 10) : (Number(t.max_ads) || 0),
      total_links: Number(t.total_links) || 1,
      ads_done: Number(t.ads_done) || 0,
      reset_in: Number(t.reset_in) || 0,
      links_done: Number(t.links_done) || 0,
      is_system: Number(t.is_system) || 0,
      is_active: t.is_active === 0 ? 0 : 1,
      is_mandatory: Number(t.is_mandatory) || 0,
    }));
  },

  updateUserTask: async (userId: number, taskId: number, state: string, adsDone = 0, linksDone = 0) => {
    await ensureSchema();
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
  },

  claimOneTimeTask: async (userId: number, taskId: number): Promise<boolean> => {
    await ensureSchema();
    const pool = getSupabasePool();
    // Double protection: check if a task_reward transaction already exists for this task title
    const txDupRes = await pool.query(
      `SELECT 1 FROM transactions tx
       JOIN tasks t ON t.id = $2
       WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
       LIMIT 1`,
      [userId, taskId]
    );
    if (txDupRes.rows.length > 0) {
      // Ensure user_tasks is synced to 'done' and reject duplicate claim
      await pool.query(
        `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
         VALUES ($1, $2, 'done', 0, 1, NOW())
         ON CONFLICT (user_id, task_id) DO UPDATE SET state = 'done', links_done = 1, updated_at = NOW()`,
        [userId, taskId]
      );
      return false;
    }

    const res = await pool.query(
      `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
       VALUES ($1, $2, 'done', 0, 1, NOW())
       ON CONFLICT (user_id, task_id) DO UPDATE SET
         state = 'done',
         links_done = 1,
         updated_at = NOW()
       WHERE user_tasks.state != 'done'
       RETURNING id`,
      [userId, taskId]
    );
    return res.rows.length > 0;
  },

  claimDailyTask: async (userId: number, taskId: number): Promise<boolean> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const txTodayRes = await pool.query(
      `SELECT 1 FROM transactions tx
       JOIN tasks t ON t.id = $2
       WHERE tx.user_id = $1
         AND tx.type = 'task_reward'
         AND tx.description = t.title
         AND DATE(tx.created_at AT TIME ZONE 'UTC') = CURRENT_DATE
       LIMIT 1`,
      [userId, taskId]
    );
    if (txTodayRes.rows.length > 0) {
      await pool.query(
        `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
         VALUES ($1, $2, 'done', 0, 1, NOW())
         ON CONFLICT (user_id, task_id) DO UPDATE SET state = 'done', links_done = 1, updated_at = NOW()`,
        [userId, taskId]
      );
      return false;
    }

    const res = await pool.query(
      `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
       VALUES ($1, $2, 'done', 0, 1, NOW())
       ON CONFLICT (user_id, task_id) DO UPDATE SET
         state = 'done',
         links_done = 1,
         updated_at = NOW()
       WHERE user_tasks.state != 'done'
          OR DATE(user_tasks.updated_at AT TIME ZONE 'UTC') < CURRENT_DATE
       RETURNING id`,
      [userId, taskId]
    );
    return res.rows.length > 0;
  },

  getAdCompletionsToday: async (userId: number, taskTitle: string): Promise<{ countToday: number; secondsSinceLast: number | null; batchCount3h: number; batchResetIn: number }> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC'))::INT as cnt_today,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '3 hours')::INT as cnt_3h,
        CEIL(EXTRACT(EPOCH FROM ((MIN(created_at) FILTER (WHERE created_at > NOW() - INTERVAL '3 hours') + INTERVAL '3 hours') - NOW()))) as batch_reset_secs,
        EXTRACT(EPOCH FROM (NOW() - MAX(created_at))) as secs_since_last
       FROM transactions
       WHERE user_id = $1 AND type = 'task_reward' AND description = $2`,
      [userId, taskTitle]
    );
    const row = res.rows[0];
    return {
      countToday: Number(row?.cnt_today) || 0,
      batchCount3h: Number(row?.cnt_3h) || 0,
      batchResetIn: row?.batch_reset_secs !== null && row?.batch_reset_secs !== undefined ? Math.max(1, Number(row.batch_reset_secs)) : 0,
      secondsSinceLast: row?.secs_since_last !== null && row?.secs_since_last !== undefined ? Number(row.secs_since_last) : null,
    };
  },

  claimAdNonce: async (nonce: string): Promise<boolean> => {
    if (!nonce) return false;
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "INSERT INTO used_ad_tokens (nonce) VALUES ($1) ON CONFLICT (nonce) DO NOTHING RETURNING nonce",
      [nonce]
    );
    return res.rows.length > 0;
  },

  claimAdRewardAtomic: async (params: {
    userId: number;
    taskId: number;
    taskTitle: string;
    nonce: string;
    dailyLimit: number;
    cooldownSeconds: number;
    rewardUsdt: number;
    rewardPoints: number;
  }): Promise<{ ok: boolean; status?: number; error?: string; nextCount?: number }> => {
    const { userId, taskId, taskTitle, nonce, dailyLimit, cooldownSeconds, rewardUsdt, rewardPoints } = params;
    if (!nonce) return { ok: false, status: 403, error: "Invalid ad verification token." };
    await ensureSchema();
    const pool = getSupabasePool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Serialize all concurrent ad claims for this user so no race condition can bypass limits
      const userRes = await client.query(
        "SELECT id, country_code FROM users WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (userRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return { ok: false, status: 404, error: "User not found." };
      }
      const countryCode = userRes.rows[0].country_code;

      // Single-use nonce check inside the same transaction
      const nonceRes = await client.query(
        "INSERT INTO used_ad_tokens (nonce) VALUES ($1) ON CONFLICT (nonce) DO NOTHING RETURNING nonce",
        [nonce]
      );
      if (nonceRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return { ok: false, status: 403, error: "This ad reward has already been claimed." };
      }

      // Check UTC daily limit, 3-hour batch limit (2 per 3h), & 5s cooldown AFTER acquiring user row lock
      const countRes = await client.query(
        `SELECT
          COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC'))::INT AS cnt_today,
          COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '3 hours')::INT AS cnt_3h,
          CEIL(EXTRACT(EPOCH FROM ((MIN(created_at) FILTER (WHERE created_at > NOW() - INTERVAL '3 hours') + INTERVAL '3 hours') - NOW()))) AS batch_reset_secs,
          EXTRACT(EPOCH FROM (NOW() - MAX(created_at))) AS secs_since_last
         FROM transactions
         WHERE user_id = $1 AND type = 'task_reward' AND description = $2`,
        [userId, taskTitle]
      );
      const countToday = Number(countRes.rows[0]?.cnt_today) || 0;
      const batchCount3h = Number(countRes.rows[0]?.cnt_3h) || 0;
      const batchResetIn = countRes.rows[0]?.batch_reset_secs ? Math.max(1, Number(countRes.rows[0].batch_reset_secs)) : 0;
      const secsRaw = countRes.rows[0]?.secs_since_last;
      const secondsSinceLast = secsRaw !== null && secsRaw !== undefined ? Number(secsRaw) : null;

      const batchLimit = dailyLimit > 0 ? dailyLimit : 3;
      if (batchCount3h >= batchLimit) {
        await client.query("ROLLBACK");
        const mins = Math.ceil(batchResetIn / 60);
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        const waitLabel = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;
        return {
          ok: false,
          status: 429,
          error: `${batchLimit} ads per 3-hour window reached. Next ads unlock in ${waitLabel}.`,
        };
      }
      if (secondsSinceLast !== null && secondsSinceLast < cooldownSeconds) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          status: 429,
          error: `Please wait ${cooldownSeconds} seconds between ad completions.`,
        };
      }

      const nextCount = batchCount3h + 1;
      const nextState = nextCount >= batchLimit ? "cooldown" : "available";

      await client.query(
        `INSERT INTO user_tasks (user_id, task_id, state, ads_done, links_done, updated_at)
         VALUES ($1, $2, $3, $4, 0, NOW())
         ON CONFLICT (user_id, task_id)
         DO UPDATE SET state = $3, ads_done = $4, links_done = 0, updated_at = NOW()`,
        [userId, taskId, nextState, nextCount]
      );

      if (rewardUsdt > 0) {
        const txId = `tx_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
        await client.query(
          "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'task_reward', $3, $4)",
          [txId, userId, rewardUsdt, taskTitle]
        );
        await client.query(
          "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2",
          [rewardUsdt, userId]
        );
      }

      if (rewardPoints > 0) {
        const nowMs = Date.now();
        const campaignActive = nowMs >= Date.parse("2026-12-17T00:00:00Z") && nowMs < Date.parse("2026-12-21T00:00:00Z");
        await client.query(
          campaignActive
            ? "UPDATE users SET country_points = COALESCE(country_points, 0) + $1, campaign_points = COALESCE(campaign_points, 0) + $1 WHERE id = $2"
            : "UPDATE users SET country_points = COALESCE(country_points, 0) + $1 WHERE id = $2",
          [rewardPoints, userId]
        );
        if (countryCode) {
          await client.query(
            "UPDATE countries SET points = COALESCE(points, 0) + $1 WHERE code = $2",
            [rewardPoints, countryCode]
          );
        }
      }

      await client.query("COMMIT");
      return { ok: true, nextCount };
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  },

  addPoints: async (userId: number, points: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT country_code FROM users WHERE id = $1", [userId]);
    if (!res.rows[0]) return;
    const nowMs = Date.now();
    const campaignActive = nowMs >= Date.parse("2026-12-17T00:00:00Z") && nowMs < Date.parse("2026-12-21T00:00:00Z");
    await pool.query(
      campaignActive
        ? "UPDATE users SET country_points = country_points + $1, campaign_points = COALESCE(campaign_points, 0) + $1 WHERE id = $2"
        : "UPDATE users SET country_points = country_points + $1 WHERE id = $2",
      [points, userId]
    );
    if (res.rows[0].country_code) {
      await pool.query("UPDATE countries SET points = points + $1 WHERE code = $2", [points, res.rows[0].country_code]);
    }
  },

  claimDailyCheckin: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const user = await supabaseDB.getUserById(userId);
    if (!user) throw new Error("User not found");

    const todayStr = new Date().toISOString().split("T")[0];
    if (user.last_checkin_date === todayStr) {
      throw new Error("Already checked in today. Please return tomorrow.");
    }

    const nextDays = (user.completed_days % 7) + 1;
    const nextStreak = user.streak + 1;
    const config = await supabaseDB.getStreakConfig();

    const isDay7 = nextDays === 7;
    const dailyReward = config.daily_reward_usdt !== undefined ? Number(config.daily_reward_usdt) : 0.20;
    const extraStreakBonus = isDay7 ? (config.day7_reward_usdt !== undefined ? Number(config.day7_reward_usdt) : 2.00) : 0;
    const totalRewardUsdt = Number((dailyReward + extraStreakBonus).toFixed(2));
    const rewardPoints = config.reward_points || 5;

    const nowMs = Date.now();
    const campaignActive = nowMs >= Date.parse("2026-12-17T00:00:00Z") && nowMs < Date.parse("2026-12-21T00:00:00Z");
    const updRes = await pool.query(
      campaignActive
        ? `UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2), streak = $2, completed_days = $3, last_checkin_date = $4, country_points = country_points + $5, campaign_points = COALESCE(campaign_points, 0) + $5
           WHERE id = $6 AND (last_checkin_date IS NULL OR last_checkin_date != $4)
           RETURNING id`
        : `UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2), streak = $2, completed_days = $3, last_checkin_date = $4, country_points = country_points + $5
           WHERE id = $6 AND (last_checkin_date IS NULL OR last_checkin_date != $4)
           RETURNING id`,
      [totalRewardUsdt, nextStreak, nextDays, todayStr, rewardPoints, userId]
    );
    if (updRes.rows.length === 0) {
      throw new Error("Already checked in today. Please return tomorrow.");
    }

    if (user.country_code) {
      await pool.query("UPDATE countries SET points = points + $1 WHERE code = $2", [rewardPoints, user.country_code]);
    }

    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'checkin_reward', $3, $4)",
      [txId, userId, dailyReward, `Day ${nextDays} Daily Check-in ($${dailyReward.toFixed(2)} USDT)`]
    );

    if (isDay7 && extraStreakBonus > 0) {
      const bonusTxId = `tx_${Date.now() + 1}_${Math.random().toString(36).substring(2, 7)}`;
      await pool.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'checkin_reward', $3, $4)",
        [bonusTxId, userId, extraStreakBonus, `🔥 7-Day Streak Completion Extra Bonus ($${extraStreakBonus.toFixed(2)} USDT)`]
      );
    }

    return {
      streak: nextStreak,
      completed_days: nextDays,
      checked_today: true,
      reward_usdt: totalRewardUsdt,
      daily_reward: dailyReward,
      extra_bonus: extraStreakBonus,
      reward_points: rewardPoints,
      is_day7: isDay7,
    };
  },

  getStreakConfig: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT daily_reward_usdt, day7_reward_usdt, reward_points FROM streak_config WHERE id = 1");
    const row = res.rows[0];
    if (!row) {
      return { daily_reward_usdt: 0.20, day7_reward_usdt: 2.00, reward_points: 5 };
    }
    return {
      daily_reward_usdt: Number(row.daily_reward_usdt) || 0.20,
      day7_reward_usdt: Number(row.day7_reward_usdt) || 2.00,
      reward_points: Number(row.reward_points) || 5,
    };
  },

  updateStreakConfig: async (dailyRewardUsdt: number, day7RewardUsdt: number, rewardPoints: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    await pool.query(
      `INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points, updated_at)
       VALUES (1, $1, $2, $3, NOW())
       ON CONFLICT (id) DO UPDATE SET
         daily_reward_usdt = EXCLUDED.daily_reward_usdt,
         day7_reward_usdt = EXCLUDED.day7_reward_usdt,
         reward_points = EXCLUDED.reward_points,
         updated_at = NOW()`,
      [dailyRewardUsdt, day7RewardUsdt, rewardPoints]
    );
    return supabaseDB.getStreakConfig();
  },

  getSystemSettings: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "SELECT welcome_bonus_usdt, referral_reward_usdt, referral_reward_points, min_withdraw_usdt, withdraw_fee_usdt, ton_withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, campaign_withdrawals_enabled, withdraw_window_ends_at, withdraw_paused_message, admin_ton_wallet, admin_evm_wallet, ton_price_usd, startup_notice_enabled, startup_notice_title, startup_notice_body FROM system_settings WHERE id = 1"
    );
    const row = res.rows[0];
    const defaultTonWallet = process.env.NEXT_PUBLIC_ADMIN_TON_WALLET || process.env.ADMIN_TON_WALLET || "";
    const defaultEvmWallet = process.env.NEXT_PUBLIC_ADMIN_EVM_WALLET || process.env.ADMIN_EVM_WALLET || "";
    if (!row) {
      return {
        welcome_bonus_usdt: 2.00,
        referral_reward_usdt: 0.50,
        referral_reward_points: 0,
        min_withdraw: 15.00,
        withdraw_fee: 0.00,
        ton_withdraw_fee: 0.50,
        prize_pool_usdt: 50000.00,
        withdrawals_enabled: true,
        campaign_withdrawals_enabled: false,
        withdraw_window_ends_at: null,
        withdraw_paused_message: "Withdrawals start from 20th December.",
        admin_ton_wallet: defaultTonWallet,
        admin_evm_wallet: defaultEvmWallet,
        ton_price_usd: 5.00,
        startup_notice_enabled: true,
        startup_notice_title: "🎉 Big Withdrawal Announcement!",
        startup_notice_body: "🚀 Big Withdrawals are opening soon! Keep completing daily tasks, claiming your streak, and growing your Guild rank so your balance is ready when payouts go live. Keep an eye on our official channel for the exact launch date!",
      };
    }
    const evmFee = row.withdraw_fee_usdt !== null && row.withdraw_fee_usdt !== undefined ? Number(row.withdraw_fee_usdt) : 0.00;
    const tonFee = row.ton_withdraw_fee_usdt !== null && row.ton_withdraw_fee_usdt !== undefined ? Number(row.ton_withdraw_fee_usdt) : evmFee;
    const windowEndsAt =
      row.withdraw_window_ends_at !== null && row.withdraw_window_ends_at !== undefined
        ? Number(row.withdraw_window_ends_at) || null
        : null;
    const isWindowExpired = Boolean(windowEndsAt && Date.now() > windowEndsAt);
    const wdEnabledEffective = Number(row.withdrawals_enabled) === 0 ? false : !isWindowExpired;
    return {
      welcome_bonus_usdt: Number(row.welcome_bonus_usdt) || 2.00,
      referral_reward_usdt: Number(row.referral_reward_usdt) || 0.50,
      referral_reward_points: row.referral_reward_points !== null && row.referral_reward_points !== undefined ? Number(row.referral_reward_points) : 0,
      min_withdraw: Number(row.min_withdraw_usdt) || 15.00,
      withdraw_fee: evmFee,
      ton_withdraw_fee: tonFee,
      prize_pool_usdt: Number(row.prize_pool_usdt) || 50000.00,
      withdrawals_enabled: wdEnabledEffective,
      campaign_withdrawals_enabled: Number(row.campaign_withdrawals_enabled) === 1,
      withdraw_window_ends_at: windowEndsAt,
      withdraw_paused_message: row.withdraw_paused_message !== null && row.withdraw_paused_message !== undefined ? String(row.withdraw_paused_message) : "",
      admin_ton_wallet: row.admin_ton_wallet || defaultTonWallet,
      admin_evm_wallet: row.admin_evm_wallet || defaultEvmWallet,
      ton_price_usd: Number(row.ton_price_usd) || 5.00,
      startup_notice_enabled: Number(row.startup_notice_enabled) === 0 ? false : true,
      startup_notice_title: row.startup_notice_title !== null && row.startup_notice_title !== undefined ? String(row.startup_notice_title) : "🎉 Big Withdrawal Announcement!",
      startup_notice_body: row.startup_notice_body !== null && row.startup_notice_body !== undefined ? String(row.startup_notice_body) : "🚀 Big Withdrawals are opening soon! Keep completing daily tasks, claiming your streak, and growing your Guild rank so your balance is ready when payouts go live. Keep an eye on our official channel for the exact launch date!",
    };
  },

  updateSystemSettings: async (settings: {
    welcome_bonus_usdt?: number;
    referral_reward_usdt?: number;
    referral_reward_points?: number;
    min_withdraw?: number;
    min_withdraw_usdt?: number;
    withdraw_fee?: number;
    withdraw_fee_usdt?: number;
    ton_withdraw_fee?: number;
    prize_pool_usdt?: number;
    withdrawals_enabled?: boolean | number;
    campaign_withdrawals_enabled?: boolean | number;
    withdraw_window_ends_at?: number | null;
    withdraw_paused_message?: string;
    admin_ton_wallet?: string;
    admin_evm_wallet?: string;
    ton_price_usd?: number;
    startup_notice_enabled?: boolean | number;
    startup_notice_title?: string;
    startup_notice_body?: string;
  }) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const current = await supabaseDB.getSystemSettings();
    const welcome = settings.welcome_bonus_usdt !== undefined ? Math.max(0, Number(settings.welcome_bonus_usdt)) : current.welcome_bonus_usdt;
    const referral = settings.referral_reward_usdt !== undefined ? Math.max(0, Number(settings.referral_reward_usdt)) : current.referral_reward_usdt;
    const referralPts = settings.referral_reward_points !== undefined ? Math.max(0, parseInt(String(settings.referral_reward_points), 10) || 0) : (current.referral_reward_points ?? 0);
    const minWd = settings.min_withdraw !== undefined ? Math.max(0, Number(settings.min_withdraw)) : (settings.min_withdraw_usdt !== undefined ? Math.max(0, Number(settings.min_withdraw_usdt)) : current.min_withdraw);
    const fee = settings.withdraw_fee !== undefined ? Math.max(0, Number(settings.withdraw_fee)) : (settings.withdraw_fee_usdt !== undefined ? Math.max(0, Number(settings.withdraw_fee_usdt)) : current.withdraw_fee);
    const tonFee = settings.ton_withdraw_fee !== undefined ? Math.max(0, Number(settings.ton_withdraw_fee)) : (current.ton_withdraw_fee ?? fee);
    const prize = settings.prize_pool_usdt !== undefined ? Math.max(0, Number(settings.prize_pool_usdt)) : current.prize_pool_usdt;
    const wdEnabled = settings.withdrawals_enabled !== undefined
      ? (settings.withdrawals_enabled === false || settings.withdrawals_enabled === 0 ? 0 : 1)
      : (current.withdrawals_enabled ? 1 : 0);
    const campWdEnabled = settings.campaign_withdrawals_enabled !== undefined
      ? (settings.campaign_withdrawals_enabled === true || settings.campaign_withdrawals_enabled === 1 ? 1 : 0)
      : (current.campaign_withdrawals_enabled ? 1 : 0);
    const windowEndsAt = settings.withdraw_window_ends_at !== undefined
      ? (settings.withdraw_window_ends_at ? Number(settings.withdraw_window_ends_at) : null)
      : (current.withdraw_window_ends_at ?? null);
    const pausedMsg = settings.withdraw_paused_message !== undefined ? String(settings.withdraw_paused_message).trim() : (current.withdraw_paused_message ?? "");
    const adminTon = settings.admin_ton_wallet !== undefined ? String(settings.admin_ton_wallet).trim() : (current.admin_ton_wallet || "");
    const adminEvm = settings.admin_evm_wallet !== undefined ? String(settings.admin_evm_wallet).trim() : (current.admin_evm_wallet || "");
    const tonPrice = settings.ton_price_usd !== undefined ? Math.max(0.01, Number(settings.ton_price_usd)) : (current.ton_price_usd || 5.00);
    const noticeEnabled = settings.startup_notice_enabled !== undefined
      ? (settings.startup_notice_enabled === false || settings.startup_notice_enabled === 0 ? 0 : 1)
      : (current.startup_notice_enabled !== false ? 1 : 0);
    const noticeTitle = settings.startup_notice_title !== undefined ? String(settings.startup_notice_title).trim() : (current.startup_notice_title ?? "🎉 Big Withdrawal Announcement!");
    const noticeBody = settings.startup_notice_body !== undefined ? String(settings.startup_notice_body).trim() : (current.startup_notice_body ?? "");

    await pool.query(
      `INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, referral_reward_points, min_withdraw_usdt, withdraw_fee_usdt, ton_withdraw_fee_usdt, prize_pool_usdt, withdrawals_enabled, campaign_withdrawals_enabled, withdraw_window_ends_at, withdraw_paused_message, admin_ton_wallet, admin_evm_wallet, ton_price_usd, startup_notice_enabled, startup_notice_title, startup_notice_body, updated_at)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
       ON CONFLICT (id) DO UPDATE SET
         welcome_bonus_usdt = EXCLUDED.welcome_bonus_usdt,
         referral_reward_usdt = EXCLUDED.referral_reward_usdt,
         referral_reward_points = EXCLUDED.referral_reward_points,
         min_withdraw_usdt = EXCLUDED.min_withdraw_usdt,
         withdraw_fee_usdt = EXCLUDED.withdraw_fee_usdt,
         ton_withdraw_fee_usdt = EXCLUDED.ton_withdraw_fee_usdt,
         prize_pool_usdt = EXCLUDED.prize_pool_usdt,
         withdrawals_enabled = EXCLUDED.withdrawals_enabled,
         campaign_withdrawals_enabled = EXCLUDED.campaign_withdrawals_enabled,
         withdraw_window_ends_at = EXCLUDED.withdraw_window_ends_at,
         withdraw_paused_message = EXCLUDED.withdraw_paused_message,
         admin_ton_wallet = EXCLUDED.admin_ton_wallet,
         admin_evm_wallet = EXCLUDED.admin_evm_wallet,
         ton_price_usd = EXCLUDED.ton_price_usd,
         startup_notice_enabled = EXCLUDED.startup_notice_enabled,
         startup_notice_title = EXCLUDED.startup_notice_title,
         startup_notice_body = EXCLUDED.startup_notice_body,
         updated_at = NOW()`,
      [welcome, referral, referralPts, minWd, fee, tonFee, prize, wdEnabled, campWdEnabled, windowEndsAt, pausedMsg, adminTon || null, adminEvm || null, tonPrice, noticeEnabled, noticeTitle, noticeBody]
    );

    return supabaseDB.getSystemSettings();
  },

  joinCountry: async (userId: number, countryCode: string, countryName: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const user = await supabaseDB.getUserById(userId);
    if (!user) throw new Error("User not found");

    await pool.query("UPDATE users SET country_code = $1, country_name = $2 WHERE id = $3", [countryCode, countryName, userId]);
    await pool.query(`
      UPDATE countries SET
        members = (SELECT COUNT(*) FROM users WHERE country_code = countries.code AND (is_banned IS NULL OR is_banned = 0)),
        points = COALESCE((SELECT SUM(country_points) FROM users WHERE country_code = countries.code AND (is_banned IS NULL OR is_banned = 0)), 0)
    `);

    const countries = await supabaseDB.getCountries();
    const joinedCountry = countries.find((c) => c.code === countryCode);
    return {
      code: countryCode,
      name: countryName,
      rank: joinedCountry?.rank || 1,
      members: joinedCountry?.members || 1,
      points: joinedCountry?.points || user.country_points || 0,
    };
  },

  getCountries: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    await pool.query(`
      UPDATE countries SET
        members = (SELECT COUNT(*) FROM users WHERE country_code = countries.code AND (is_banned IS NULL OR is_banned = 0)),
        points = COALESCE((SELECT SUM(country_points) FROM users WHERE country_code = countries.code AND (is_banned IS NULL OR is_banned = 0)), 0)
    `);

    const activeRes = await pool.query("SELECT * FROM countries WHERE members > 0 OR points > 0 ORDER BY points DESC, members DESC, name ASC");
    const unjoinedRes = await pool.query("SELECT * FROM countries WHERE members = 0 AND points = 0 ORDER BY name ASC");

    const ranked = activeRes.rows.map((c: any, idx: number) => ({
      code: c.code,
      name: c.name,
      rank: idx + 1,
      members: Number(c.members) || 0,
      points: Number(c.points) || 0,
    }));

    const unranked = unjoinedRes.rows.map((c: any) => ({
      code: c.code,
      name: c.name,
      rank: 0,
      members: 0,
      points: 0,
    }));

    return [...ranked, ...unranked];
  },

  getGuildMembers: async (countryCode: string, currentUserId?: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "SELECT id, username, first_name, last_name, country_points FROM users WHERE country_code = $1 AND (is_banned IS NULL OR is_banned = 0) ORDER BY country_points DESC, id ASC",
      [countryCode]
    );
    return res.rows.map((u: any, index: number) => ({
      name: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username || `User #${u.id}`,
      points: Number(u.country_points) || 0,
      rank: index + 1,
      id: Number(u.id),
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  getGuildMessages: async (countryCode: string, userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const user = await supabaseDB.getUserById(userId);
    if (!user || user.country_code !== countryCode) {
      throw new Error("Only joined members of this guild can view its chat.");
    }

    const res = await pool.query(
      `SELECT id, country_code, user_id, sender_name, message, COALESCE(is_mod, 0) as is_mod, created_at
       FROM (
         SELECT id, country_code, user_id, sender_name, message, is_mod, created_at
         FROM guild_messages
         WHERE country_code = $1
         ORDER BY id DESC
         LIMIT 60
       ) sub
       ORDER BY id ASC`,
      [countryCode]
    );

    return res.rows.map((m: any) => ({
      id: Number(m.id),
      country_code: String(m.country_code),
      user_id: m.user_id !== null ? Number(m.user_id) : 0,
      sender_name: String(m.sender_name || "Member"),
      message: String(m.message || ""),
      is_mod: Number(m.is_mod) === 1,
      created_at: m.created_at ? new Date(m.created_at).toISOString() : new Date().toISOString(),
      is_me: m.user_id !== null && Number(m.user_id) === Number(userId),
    }));
  },

  sendGuildMessage: async (countryCode: string, userId: number, rawMessage: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const user = await supabaseDB.getUserById(userId);
    if (!user || user.country_code !== countryCode) {
      throw new Error("You must join this guild to send messages.");
    }

    const text = String(rawMessage || "").replace(/\s+/g, " ").trim();
    if (!text) {
      throw new Error("Message cannot be empty.");
    }
    if (text.length > 400) {
      throw new Error("Message is too long (max 400 characters).");
    }

    const senderName =
      `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
      (user.username ? `@${user.username}` : `User #${user.id}`);

    const res = await pool.query(
      `INSERT INTO guild_messages (country_code, user_id, sender_name, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, country_code, user_id, sender_name, message, created_at`,
      [countryCode, userId, senderName, text]
    );

    const m = res.rows[0];
    return {
      id: Number(m.id),
      country_code: String(m.country_code),
      user_id: Number(m.user_id),
      sender_name: String(m.sender_name),
      message: String(m.message),
      created_at: m.created_at ? new Date(m.created_at).toISOString() : new Date().toISOString(),
      is_me: true,
    };
  },

  adminGetModNotifications: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(`
      SELECT gm.id, gm.country_code, COALESCE(c.name, UPPER(gm.country_code)) as country_name,
             gm.user_id, gm.sender_name, gm.message, gm.created_at
      FROM guild_messages gm
      LEFT JOIN countries c ON LOWER(c.code) = LOWER(gm.country_code)
      WHERE COALESCE(gm.is_mod, 0) = 0
        AND gm.message ILIKE '%@mod%'
        AND COALESCE(gm.mod_handled, 0) = 0
      ORDER BY gm.id DESC
      LIMIT 40
    `);
    return res.rows.map((r: any) => ({
      id: Number(r.id),
      country_code: String(r.country_code),
      country_name: String(r.country_name || r.country_code),
      user_id: r.user_id !== null ? Number(r.user_id) : 0,
      sender_name: String(r.sender_name || "Member"),
      message: String(r.message || ""),
      created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    }));
  },

  adminGetGuildChat: async (countryCode: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanCode = String(countryCode || "").trim().toLowerCase();
    const countries = await supabaseDB.getCountries();
    const active = countries
      .filter((c: any) => Number(c.members) > 0)
      .sort((a: any, b: any) => Number(b.points) - Number(a.points) || Number(b.members) - Number(a.members));
    const idx = active.findIndex((c: any) => String(c.code).toLowerCase() === cleanCode);
    const rank = idx >= 0 ? idx + 1 : 1;
    const countryObj = countries.find((c: any) => String(c.code).toLowerCase() === cleanCode);
    const modName = getModeratorForRank(rank);

    const res = await pool.query(
      `SELECT id, country_code, user_id, sender_name, message, COALESCE(is_mod, 0) as is_mod, COALESCE(mod_handled, 0) as mod_handled, created_at
       FROM (
         SELECT id, country_code, user_id, sender_name, message, is_mod, mod_handled, created_at
         FROM guild_messages
         WHERE LOWER(country_code) = $1
         ORDER BY id DESC
         LIMIT 80
       ) sub
       ORDER BY id ASC`,
      [cleanCode]
    );

    return {
      country_code: cleanCode,
      country_name: countryObj?.name || cleanCode.toUpperCase(),
      rank,
      mod_name: modName,
      messages: res.rows.map((m: any) => ({
        id: Number(m.id),
        country_code: String(m.country_code),
        user_id: m.user_id !== null ? Number(m.user_id) : 0,
        sender_name: String(m.sender_name || "Member"),
        message: String(m.message || ""),
        is_mod: Number(m.is_mod) === 1,
        mod_handled: Number(m.mod_handled) === 1,
        created_at: m.created_at ? new Date(m.created_at).toISOString() : new Date().toISOString(),
      })),
    };
  },

  adminSendGuildModMessage: async (countryCode: string, rawMessage: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanCode = String(countryCode || "").trim().toLowerCase();
    if (!cleanCode) throw new Error("Country code is required.");

    const text = String(rawMessage || "").replace(/\s+/g, " ").trim();
    if (!text) throw new Error("Message cannot be empty.");
    if (text.length > 500) throw new Error("Message is too long (max 500 characters).");

    const countries = await supabaseDB.getCountries();
    const active = countries
      .filter((c: any) => Number(c.members) > 0)
      .sort((a: any, b: any) => Number(b.points) - Number(a.points) || Number(b.members) - Number(a.members));
    const idx = active.findIndex((c: any) => String(c.code).toLowerCase() === cleanCode);
    const rank = idx >= 0 ? idx + 1 : 1;
    const modName = getModeratorForRank(rank);
    const senderName = `👑 Mod ${modName}`;

    const res = await pool.query(
      `INSERT INTO guild_messages (country_code, user_id, sender_name, message, is_mod, mod_handled)
       VALUES ($1, NULL, $2, $3, 1, 1)
       RETURNING id, country_code, user_id, sender_name, message, is_mod, created_at`,
      [cleanCode, senderName, text]
    );

    await pool.query(
      `UPDATE guild_messages SET mod_handled = 1
       WHERE LOWER(country_code) = $1 AND message ILIKE '%@mod%' AND COALESCE(mod_handled, 0) = 0`,
      [cleanCode]
    );

    const m = res.rows[0];
    return {
      id: Number(m.id),
      country_code: String(m.country_code),
      user_id: 0,
      sender_name: String(m.sender_name),
      message: String(m.message),
      is_mod: true,
      created_at: m.created_at ? new Date(m.created_at).toISOString() : new Date().toISOString(),
    };
  },

  adminResolveModNotification: async (id?: number, countryCode?: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    if (id && id > 0) {
      await pool.query("UPDATE guild_messages SET mod_handled = 1 WHERE id = $1", [id]);
    } else if (countryCode) {
      await pool.query(
        "UPDATE guild_messages SET mod_handled = 1 WHERE LOWER(country_code) = LOWER($1) AND message ILIKE '%@mod%'",
        [countryCode]
      );
    }
    return { ok: true };
  },

  getGlobalLeaderboard: async (currentUserId?: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(`
      SELECT u.id, u.username, u.first_name, u.last_name, u.country_code, u.balance_usdt,
        (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id AND r.referral_reward_paid = 1) as referrals,
        (CASE
          WHEN (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id AND r.referral_reward_paid = 1) = 0 THEN 0
          ELSE COALESCE((SELECT SUM(amount_usdt) FROM transactions t WHERE t.user_id = u.id AND t.type = 'referral_reward'), 0)
        END) as earned_usdt
      FROM users u
      WHERE (u.is_banned IS NULL OR u.is_banned = 0)
      ORDER BY referrals DESC, earned_usdt DESC, u.balance_usdt DESC
      LIMIT 20
    `);
    return res.rows.map((u: any, index: number) => ({
      rank: index + 1,
      name: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username || `User #${u.id}`,
      country_code: u.country_code || null,
      referrals: Number(u.referrals) || 0,
      earned_usdt: Number(u.earned_usdt) || 0,
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  getCountryLeaderboard: async (countryCode: string, currentUserId?: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.country_code, u.balance_usdt,
        (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id AND r.referral_reward_paid = 1) as referrals,
        (CASE
          WHEN (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id AND r.referral_reward_paid = 1) = 0 THEN 0
          ELSE COALESCE((SELECT SUM(amount_usdt) FROM transactions t WHERE t.user_id = u.id AND t.type = 'referral_reward'), 0)
        END) as earned_usdt
       FROM users u
       WHERE u.country_code = $1 AND (u.is_banned IS NULL OR u.is_banned = 0)
       ORDER BY referrals DESC, earned_usdt DESC, u.balance_usdt DESC
       LIMIT 20`,
      [countryCode]
    );
    return res.rows.map((u: any, index: number) => ({
      rank: index + 1,
      name: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username || `User #${u.id}`,
      country_code: u.country_code || countryCode,
      referrals: Number(u.referrals) || 0,
      earned_usdt: Number(u.earned_usdt) || 0,
      is_me: currentUserId ? Number(u.id) === Number(currentUserId) : false,
    }));
  },

  addTransaction: async (userId: number, type: string, amount: number, description?: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const id = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, $3, $4, $5)",
      [id, userId, type, amount, description || type]
    );
    await pool.query("UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2", [amount, userId]);
    return id;
  },

  getUserTransactions: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50", [userId]);
    return res.rows.map((t: any) => ({
      ...t,
      user_id: Number(t.user_id),
      amount_usdt: Number(t.amount_usdt) || 0,
      created_at: t.created_at ? new Date(t.created_at).toISOString() : new Date().toISOString(),
    }));
  },

  requestWithdrawal: async (
    userId: number,
    wallet: string,
    fee?: number,
    feeTxHash?: string | null,
    feeNetwork?: string | null
  ) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const user = await supabaseDB.getUserById(userId);
    if (!user) throw new Error("User not found");
    const sysSettings = await supabaseDB.getSystemSettings();
    const isAdmin = await isAdminTelegramId(user.telegram_id);
    const hasCampaignAccess =
      Boolean(sysSettings.campaign_withdrawals_enabled) &&
      (isAdmin || (Number(user.campaign_points) || 0) >= 100);

    if (!sysSettings.withdrawals_enabled && !hasCampaignAccess) {
      throw new Error(sysSettings.withdraw_paused_message || "Withdrawals are currently paused.");
    }

    const amount = Number(user.balance_usdt.toFixed(2));
    const minWithdraw = sysSettings.min_withdraw || 15.0;
    const defaultNetFee = feeNetwork === "ton"
      ? (sysSettings.ton_withdraw_fee ?? sysSettings.withdraw_fee ?? 0.0)
      : (sysSettings.withdraw_fee ?? 0.0);
    const effectiveFee = fee !== undefined ? fee : defaultNetFee;

    if (amount < minWithdraw) {
      throw new Error(`Minimum withdrawal amount is ${minWithdraw.toFixed(2)} USDT`);
    }

    if (effectiveFee > 0) {
      if (!feeTxHash || !String(feeTxHash).trim()) {
        throw new Error(`Please pay the $${effectiveFee.toFixed(2)} verification fee via your connected wallet before submitting.`);
      }
      const cleanFeeHash = String(feeTxHash).trim();
      const dupWd = await pool.query("SELECT id FROM withdrawals WHERE fee_tx_hash = $1", [cleanFeeHash]);
      const dupNft = await pool.query("SELECT id FROM nft_orders WHERE tx_hash = $1", [cleanFeeHash]);
      if (dupWd.rows.length > 0 || dupNft.rows.length > 0) {
        throw new Error("This payment transaction has already been used.");
      }
    }

    const sendAmount = effectiveFee > 0 ? amount : Math.max(0, Number((amount - effectiveFee).toFixed(2)));
    const wdId = `wd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Atomic balance debit: prevents double-withdrawal race conditions
    const debitRes = await pool.query(
      "UPDATE users SET balance_usdt = 0.00 WHERE id = $1 AND balance_usdt >= $2 RETURNING id",
      [userId, minWithdraw]
    );
    if (debitRes.rows.length === 0) {
      throw new Error("Insufficient balance or withdrawal already in progress.");
    }

    await pool.query(
      `INSERT INTO withdrawals (id, user_id, amount_usdt, send_usdt, wallet_address, status, fee_paid_usdt, fee_tx_hash, fee_network)
       VALUES ($1, $2, $3, $4, $5, 'processing', $6, $7, $8)`,
      [wdId, userId, amount, sendAmount, wallet, effectiveFee, feeTxHash || null, feeNetwork || null]
    );

    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'withdrawal_debit', $3, $4)",
      [txId, userId, -amount, `Withdrawal to ${wallet.substring(0, 8)}...`]
    );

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

  getUserWithdrawals: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM withdrawals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50", [userId]);
    return res.rows.map((w: any) => ({
      id: w.id,
      user_id: Number(w.user_id),
      amount_usdt: Number(w.amount_usdt) || 0,
      send_usdt: Number(w.send_usdt) || 0,
      wallet: w.wallet_address || "",
      wallet_address: w.wallet_address || "",
      status: w.status,
      tx_hash: w.tx_hash || null,
      fee_paid_usdt: Number(w.fee_paid_usdt) || 0,
      fee_tx_hash: w.fee_tx_hash || null,
      fee_network: w.fee_network || null,
      created_at: w.created_at ? new Date(w.created_at).toISOString() : new Date().toISOString(),
    }));
  },

  // === ADMIN PANEL OPERATIONS ===
  getAdminStats: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const userRes = await pool.query("SELECT COUNT(*) as total_users, COALESCE(SUM(balance_usdt), 0) as total_balance FROM users");
    const wdRes = await pool.query(`
      SELECT
        COUNT(*) as total_withdrawals,
        COALESCE(SUM(amount_usdt), 0) as total_withdraw_amount,
        COALESCE(SUM(CASE WHEN status IN ('processing', 'pending') THEN 1 ELSE 0 END), 0) as pending_withdrawals,
        COALESCE(SUM(CASE WHEN status IN ('processing', 'pending') THEN amount_usdt ELSE 0 END), 0) as pending_withdraw_amount,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount_usdt ELSE 0 END), 0) as paid_withdraw_amount
      FROM withdrawals
    `);
    const refRes = await pool.query("SELECT COUNT(*) as count FROM users WHERE referred_by_id IS NOT NULL");
    const taskDoneRes = await pool.query("SELECT COUNT(*) as count FROM user_tasks WHERE state = 'done'");
    const todayStr = new Date().toISOString().split("T")[0];
    const activeRes = await pool.query("SELECT COUNT(*) as count FROM users WHERE last_checkin_date = $1 OR DATE(last_active_at) = CURRENT_DATE", [todayStr]);
    const topCountriesRes = await pool.query("SELECT code, name, members, points FROM countries ORDER BY points DESC, members DESC LIMIT 6");

    const userRow = userRes.rows[0] || {};
    const wdRow = wdRes.rows[0] || {};

    return {
      total_users: Number(userRow.total_users) || 0,
      total_balance: Number(Number(userRow.total_balance || 0).toFixed(2)),
      total_withdrawals: Number(wdRow.total_withdrawals) || 0,
      total_withdraw_amount: Number(Number(wdRow.total_withdraw_amount || 0).toFixed(2)),
      pending_withdrawals: Number(wdRow.pending_withdrawals) || 0,
      pending_withdraw_amount: Number(Number(wdRow.pending_withdraw_amount || 0).toFixed(2)),
      paid_withdraw_amount: Number(Number(wdRow.paid_withdraw_amount || 0).toFixed(2)),
      total_referrals: Number(refRes.rows[0]?.count) || 0,
      total_tasks_completed: Number(taskDoneRes.rows[0]?.count) || 0,
      active_today: Number(activeRes.rows[0]?.count) || 0,
      top_countries: topCountriesRes.rows.map((c: any) => ({ ...c, members: Number(c.members) || 0, points: Number(c.points) || 0 })),
      streak_config: await supabaseDB.getStreakConfig(),
      settings: await supabaseDB.getSystemSettings(),
    };
  },

  getTaskById: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM tasks WHERE id = $1", [id]);
    const t = res.rows[0];
    if (!t) return null;
    return {
      ...t,
      id: Number(t.id),
      reward_usdt: Number(t.reward_usdt) || 0,
      reward_points: Number(t.reward_points) || 5,
      max_ads: (t.mode === "ad" || t.mode === "popup") ? (Number(t.max_ads) || 10) : (Number(t.max_ads) || 0),
      total_links: Number(t.total_links) || 1,
      is_system: Number(t.is_system) || 0,
      is_active: t.is_active === 0 ? 0 : 1,
      is_mandatory: Number(t.is_mandatory) || 0,
    };
  },

  getTasks: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM tasks ORDER BY id DESC");
    return res.rows.map((t: any) => ({
      ...t,
      id: Number(t.id),
      reward_usdt: Number(t.reward_usdt) || 0,
      reward_points: Number(t.reward_points) || 5,
      max_ads: (t.mode === "ad" || t.mode === "popup") ? (Number(t.max_ads) || 10) : (Number(t.max_ads) || 0),
      total_links: Number(t.total_links) || 1,
      is_system: Number(t.is_system) || 0,
      is_active: t.is_active === 0 ? 0 : 1,
      is_mandatory: Number(t.is_mandatory) || 0,
    }));
  },

  getMandatoryJoinChannelsForUser: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT t.*,
        (
          COALESCE(ut.state, 'available') = 'done'
          OR EXISTS (
            SELECT 1 FROM transactions tx
            WHERE tx.user_id = $1 AND tx.type = 'task_reward' AND tx.description = t.title
          )
        ) as already_claimed
       FROM tasks t
       LEFT JOIN user_tasks ut ON t.id = ut.task_id AND ut.user_id = $1
       WHERE t.mode = 'join'
         AND t.is_mandatory = 1
         AND (t.is_active IS NULL OR t.is_active = 1)
       ORDER BY t.id DESC`,
      [userId]
    );
    return res.rows.map((t: any) => ({
      ...t,
      id: Number(t.id),
      reward_usdt: Number(t.reward_usdt) || 0,
      reward_points: Number(t.reward_points) || 5,
      is_mandatory: Number(t.is_mandatory) || 0,
      already_claimed: Boolean(t.already_claimed),
    }));
  },

  adminGetAllTasks: async () => supabaseDB.getTasks(),

  adminCreateTask: async (task: {
    title: string;
    category?: string;
    reward_usdt: number;
    reward_points?: number;
    mode?: string;
    url?: string;
    description?: string;
    max_ads?: number;
    total_links?: number;
    is_mandatory?: number;
  }) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const maxRes = await pool.query("SELECT COALESCE(MAX(id), 100) as max_id FROM tasks");
    const nextId = Number(maxRes.rows[0]?.max_id || 100) + 1;
    const isMandatory = task.mode === "join" && Number(task.is_mandatory) === 1 ? 1 : 0;
    const res = await pool.query(
      `INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active, is_mandatory)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 1, $11)
       RETURNING *`,
      [
        nextId,
        task.title,
        task.category || "daily",
        Number(task.reward_usdt) || 0.10,
        Number(task.reward_points) || 5,
        task.mode || "link",
        task.url || null,
        task.description || "",
        Number(task.max_ads) || 0,
        Number(task.total_links) || 1,
        isMandatory,
      ]
    );
    return res.rows[0];
  },

  adminGetPromos: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM promo_codes ORDER BY id DESC");
    return res.rows.map((p: any) => ({
      ...p,
      id: Number(p.id),
      reward_usdt: Number(p.reward_usdt) || 0,
      reward_points: Number(p.reward_points) || 0,
      max_claims: Number(p.max_claims) || 50,
      used_count: Number(p.used_count) || 0,
      is_active: Number(p.is_active) === 0 ? 0 : 1,
    }));
  },

  adminCreatePromo: async (input: {
    code: string;
    reward_usdt: number;
    reward_points?: number;
    max_claims?: number;
  }) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanCode = String(input.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) {
      throw new Error("Promo code must be 3-32 characters (letters, numbers, _ or -).");
    }
    const rewardUsdt = Math.max(0, Number(input.reward_usdt) || 0);
    const rewardPoints = Math.max(0, parseInt(String(input.reward_points || 0), 10) || 0);
    if (rewardUsdt <= 0 && rewardPoints <= 0) {
      throw new Error("Promo reward must be greater than 0.");
    }
    const maxClaims = Math.max(1, parseInt(String(input.max_claims || 50), 10) || 50);

    const existing = await pool.query("SELECT id FROM promo_codes WHERE UPPER(code) = $1", [cleanCode]);
    if (existing.rows.length > 0) {
      throw new Error(`Promo code "${cleanCode}" already exists.`);
    }

    const res = await pool.query(
      `INSERT INTO promo_codes (code, reward_usdt, reward_points, max_claims, used_count, is_active)
       VALUES ($1, $2, $3, $4, 0, 1)
       RETURNING *`,
      [cleanCode, rewardUsdt, rewardPoints, maxClaims]
    );
    const p = res.rows[0];
    return {
      ...p,
      id: Number(p.id),
      reward_usdt: Number(p.reward_usdt) || 0,
      reward_points: Number(p.reward_points) || 0,
      max_claims: Number(p.max_claims) || 50,
      used_count: Number(p.used_count) || 0,
      is_active: Number(p.is_active) === 0 ? 0 : 1,
    };
  },

  adminTogglePromo: async (id: number, isActive: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "UPDATE promo_codes SET is_active = $1 WHERE id = $2 RETURNING *",
      [isActive === 0 ? 0 : 1, id]
    );
    if (res.rows.length === 0) throw new Error("Promo code not found");
    return res.rows[0];
  },

  adminDeletePromo: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    await pool.query("DELETE FROM promo_codes WHERE id = $1", [id]);
  },

  claimTelegramUpdateId: async (updateId: number): Promise<boolean> => {
    if (!updateId || !Number.isFinite(updateId)) return true;
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "INSERT INTO processed_telegram_updates (update_id) VALUES ($1) ON CONFLICT (update_id) DO NOTHING RETURNING update_id",
      [updateId]
    );
    return res.rows.length > 0;
  },

  claimPromoCode: async (
    telegramId: string,
    rawCode: string
  ): Promise<{
    ok: boolean;
    reason?: "not_registered" | "not_found" | "already_claimed" | "expired";
    error?: string;
    code?: string;
    reward_usdt?: number;
    reward_points?: number;
    used_count?: number;
    max_claims?: number;
  }> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false, reason: "not_found", error: "Please provide a promo code." };
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const userRes = await client.query(
        "SELECT id, country_code FROM users WHERE telegram_id = $1 FOR UPDATE",
        [String(telegramId)]
      );
      if (userRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          reason: "not_registered",
          error: "Please open Christmas Wallet Mini App first to activate your account.",
        };
      }
      const user = userRes.rows[0];
      const userId = Number(user.id);

      const promoRes = await client.query(
        "SELECT * FROM promo_codes WHERE UPPER(code) = $1 FOR UPDATE",
        [cleanCode]
      );
      if (promoRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return { ok: false, reason: "not_found", error: "Invalid promo code. Please check and try again." };
      }
      const promo = promoRes.rows[0];
      const promoId = Number(promo.id);
      const maxClaims = Number(promo.max_claims) || 50;
      const usedCount = Number(promo.used_count) || 0;

      const dupRes = await client.query(
        "SELECT 1 FROM promo_claims WHERE promo_id = $1 AND user_id = $2",
        [promoId, userId]
      );
      if (dupRes.rows.length > 0) {
        await client.query("ROLLBACK");
        return { ok: false, reason: "already_claimed", error: "You have already claimed this promo code!" };
      }

      if (Number(promo.is_active) !== 1 || usedCount >= maxClaims) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          reason: "expired",
          error: "All the rewards are claimed already! This promo code has expired.",
        };
      }

      await client.query(
        "INSERT INTO promo_claims (promo_id, user_id) VALUES ($1, $2)",
        [promoId, userId]
      );
      await client.query(
        "UPDATE promo_codes SET used_count = used_count + 1 WHERE id = $1",
        [promoId]
      );

      const rewardUsdt = Number(promo.reward_usdt) || 0;
      const rewardPoints = Number(promo.reward_points) || 0;

      if (rewardUsdt > 0) {
        const txId = `tx_${Date.now()}_promo_${promoId}_${userId}`;
        await client.query(
          "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'promo_reward', $3, $4)",
          [txId, userId, rewardUsdt, `Promo code: ${promo.code}`]
        );
        await client.query(
          "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2",
          [rewardUsdt, userId]
        );
      }

      if (rewardPoints > 0) {
        await client.query(
          "UPDATE users SET country_points = country_points + $1 WHERE id = $2",
          [rewardPoints, userId]
        );
        if (user.country_code) {
          await client.query(
            "UPDATE countries SET points = points + $1 WHERE code = $2",
            [rewardPoints, user.country_code]
          );
        }
      }

      await client.query("COMMIT");
      return {
        ok: true,
        code: promo.code,
        reward_usdt: rewardUsdt,
        reward_points: rewardPoints,
        used_count: usedCount + 1,
        max_claims: maxClaims,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  adminUpdateTask: async (id: number, task: Partial<{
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
    is_mandatory: number;
  }>) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const existing = await supabaseDB.getTaskById(id);
    if (!existing) throw new Error("Task not found");
    const nextMode = task.mode ?? existing.mode;
    const nextMandatory = nextMode === "join"
      ? (task.is_mandatory !== undefined ? (Number(task.is_mandatory) === 1 ? 1 : 0) : (Number(existing.is_mandatory) || 0))
      : 0;
    const res = await pool.query(
      `UPDATE tasks SET
         title = $1, category = $2, reward_usdt = $3, reward_points = $4, mode = $5, url = $6, description = $7, max_ads = $8, total_links = $9, is_active = $10, is_mandatory = $11
       WHERE id = $12
       RETURNING *`,
      [
        task.title ?? existing.title,
        task.category ?? existing.category,
        task.reward_usdt !== undefined ? Number(task.reward_usdt) : existing.reward_usdt,
        task.reward_points !== undefined ? Number(task.reward_points) : existing.reward_points,
        nextMode,
        task.url !== undefined ? task.url : existing.url,
        task.description !== undefined ? task.description : existing.description,
        task.max_ads !== undefined ? Number(task.max_ads) : existing.max_ads,
        task.total_links !== undefined ? Number(task.total_links) : existing.total_links,
        task.is_active !== undefined ? Number(task.is_active) : existing.is_active,
        nextMandatory,
        id,
      ]
    );
    return res.rows[0];
  },

  adminToggleTaskActive: async (id: number, isActive: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const existing = await supabaseDB.getTaskById(id);
    if (!existing) throw new Error("Task not found");
    const res = await pool.query("UPDATE tasks SET is_active = $1 WHERE id = $2 RETURNING *", [isActive ? 1 : 0, id]);
    return res.rows[0];
  },

  adminDeleteTask: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const existing = await supabaseDB.getTaskById(id);
    if (!existing) return true;
    if (existing.is_system === 1 || [103, 104, 105, 106].includes(id) || ["guild", "ad", "popup"].includes(existing.mode)) {
      throw new Error("Core in-app tasks cannot be deleted. You can disable or edit them instead.");
    }
    await pool.query("DELETE FROM user_tasks WHERE task_id = $1", [id]);
    await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
    return true;
  },

  adminGetAllWithdrawals: async (statusFilter?: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    let query = `
      SELECT w.*, u.username, u.first_name, u.last_name, u.telegram_id
      FROM withdrawals w
      LEFT JOIN users u ON w.user_id = u.id
    `;
    const res = statusFilter && statusFilter !== "all"
      ? await pool.query(`${query} WHERE w.status = $1 ORDER BY w.created_at DESC LIMIT 100`, [statusFilter])
      : await pool.query(`${query} ORDER BY w.created_at DESC LIMIT 100`);

    return res.rows.map((w: any) => ({
      ...w,
      user_id: Number(w.user_id),
      amount_usdt: Number(w.amount_usdt) || 0,
      send_usdt: Number(w.send_usdt) || 0,
      fee_paid_usdt: Number(w.fee_paid_usdt) || 0,
      created_at: w.created_at ? new Date(w.created_at).toISOString() : new Date().toISOString(),
    }));
  },

  adminUpdateWithdrawal: async (id: string, action: "approve" | "reject" | "update_tx", txHash?: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const wdRes = await pool.query("SELECT * FROM withdrawals WHERE id = $1", [id]);
    const wd = wdRes.rows[0];
    if (!wd) throw new Error("Withdrawal not found");

    if (action === "update_tx") {
      const finalHash = txHash?.trim();
      if (!finalHash) throw new Error("Transaction hash or link is required");
      await pool.query("UPDATE withdrawals SET tx_hash = $1 WHERE id = $2", [finalHash, id]);
      return { success: true, tx_hash: finalHash };
    }

    if (wd.status === "completed" || wd.status === "rejected") {
      throw new Error(`Withdrawal already ${wd.status}`);
    }

    if (action === "approve") {
      const finalHash = txHash?.trim() || `0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;
      const upd = await pool.query(
        "UPDATE withdrawals SET status = 'completed', tx_hash = $1 WHERE id = $2 AND status IN ('processing', 'pending') RETURNING id",
        [finalHash, id]
      );
      if (upd.rows.length === 0) throw new Error("Withdrawal already processed");
      return { success: true, status: "completed", tx_hash: finalHash };
    } else {
      const upd = await pool.query(
        "UPDATE withdrawals SET status = 'rejected' WHERE id = $1 AND status IN ('processing', 'pending') RETURNING id",
        [id]
      );
      if (upd.rows.length === 0) throw new Error("Withdrawal already processed");
      await pool.query("UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2", [Number(wd.amount_usdt), Number(wd.user_id)]);
      const txId = `tx_${Date.now()}_refund`;
      await pool.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'withdrawal_refund', $3, 'Withdrawal rejected & refunded')",
        [txId, Number(wd.user_id), Number(wd.amount_usdt)]
      );
      return { success: true, status: "rejected", refunded: Number(wd.amount_usdt) };
    }
  },

  adminGetAllUsers: async (search?: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    let query = `
      SELECT u.id, u.telegram_id, u.username, u.first_name, u.last_name, u.balance_usdt,
             COALESCE(u.country_points, 0) as points,
             u.country_code, u.country_name, u.streak, u.created_at, u.last_active_at,
             COALESCE(u.is_banned, 0) as is_banned,
             (SELECT COUNT(*) FROM users r WHERE r.referred_by_id = u.id) as referral_count
      FROM users u
    `;
    const res = search && search.trim()
      ? await pool.query(`${query} WHERE u.telegram_id ILIKE $1 OR u.username ILIKE $1 OR u.first_name ILIKE $1 ORDER BY u.id DESC LIMIT 50`, [`%${search.trim()}%`])
      : await pool.query(`${query} ORDER BY u.id DESC LIMIT 50`);

    return res.rows.map((u: any) => ({
      ...u,
      id: Number(u.id),
      balance_usdt: Number(u.balance_usdt) || 0,
      points: Number(u.points) || 0,
      streak: Number(u.streak) || 0,
      is_banned: Number(u.is_banned) === 1 ? 1 : 0,
      referral_count: Number(u.referral_count) || 0,
    }));
  },

  adminGetUserDetails: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const userRes = await pool.query("SELECT * FROM users WHERE id = $1", [userId]);
    if (!userRes.rows[0]) throw new Error("User not found");
    const user = mapUserRow(userRes.rows[0]);

    let referrer: any = null;
    if (user.referred_by_id) {
      const refRes = await pool.query(
        "SELECT id, telegram_id, username, first_name, last_name FROM users WHERE id = $1",
        [user.referred_by_id]
      );
      if (refRes.rows[0]) {
        referrer = {
          id: Number(refRes.rows[0].id),
          telegram_id: String(refRes.rows[0].telegram_id),
          username: refRes.rows[0].username || null,
          first_name: refRes.rows[0].first_name || "User",
        };
      }
    }

    const [txRes, tasksRes, refsRes, wdRes, nftsRes] = await Promise.all([
      pool.query("SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100", [userId]),
      pool.query(
        `SELECT ut.task_id, ut.state, ut.ads_done, ut.links_done, ut.updated_at, t.title, t.mode, t.reward_usdt, t.reward_points
         FROM user_tasks ut
         JOIN tasks t ON ut.task_id = t.id
         WHERE ut.user_id = $1
         ORDER BY ut.updated_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT id, telegram_id, username, first_name, last_name, balance_usdt, referral_reward_paid, created_at
         FROM users WHERE referred_by_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [userId]
      ),
      pool.query("SELECT * FROM withdrawals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50", [userId]),
      pool.query(
        `SELECT un.*, n.title, n.image_url, n.rarity
         FROM user_nfts un
         JOIN nfts n ON un.nft_id = n.id
         WHERE un.user_id = $1 ORDER BY un.purchased_at DESC`,
        [userId]
      ),
    ]);

    return {
      user,
      referrer,
      transactions: txRes.rows.map((t: any) => ({
        ...t,
        amount_usdt: Number(t.amount_usdt) || 0,
        created_at: t.created_at ? new Date(t.created_at).toISOString() : new Date().toISOString(),
      })),
      tasks: tasksRes.rows.map((t: any) => ({
        ...t,
        task_id: Number(t.task_id),
        reward_usdt: Number(t.reward_usdt) || 0,
        reward_points: Number(t.reward_points) || 0,
        ads_done: Number(t.ads_done) || 0,
        links_done: Number(t.links_done) || 0,
      })),
      referrals: refsRes.rows.map((r: any) => ({
        id: Number(r.id),
        telegram_id: String(r.telegram_id),
        username: r.username || null,
        first_name: r.first_name || "User",
        last_name: r.last_name || "",
        balance_usdt: Number(r.balance_usdt) || 0,
        referral_reward_paid: Number(r.referral_reward_paid) || 0,
        created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      })),
      withdrawals: wdRes.rows.map((w: any) => ({
        ...w,
        amount_usdt: Number(w.amount_usdt) || 0,
        send_usdt: Number(w.send_usdt) || 0,
        fee_paid_usdt: Number(w.fee_paid_usdt) || 0,
        created_at: w.created_at ? new Date(w.created_at).toISOString() : new Date().toISOString(),
      })),
      nfts: nftsRes.rows.map((n: any) => ({
        ...n,
        purchase_price: Number(n.purchase_price) || 0,
        purchased_at: n.purchased_at ? new Date(n.purchased_at).toISOString() : new Date().toISOString(),
      })),
    };
  },

  adminAdjustUserBalance: async (userId: number, amount: number, reason?: string, pointsDelta = 0) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanAmount = Number(amount) || 0;
    const cleanPoints = Math.trunc(Number(pointsDelta) || 0);

    if (cleanAmount !== 0) {
      await pool.query("UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2", [cleanAmount, userId]);
    }
    if (cleanPoints !== 0) {
      await pool.query("UPDATE users SET country_points = GREATEST(0, COALESCE(country_points, 0) + $1) WHERE id = $2", [cleanPoints, userId]);
      await supabaseDB.getCountries();
    }

    const txId = `tx_${Date.now()}_adj`;
    const pointsNote = cleanPoints !== 0 ? ` (${cleanPoints > 0 ? "+" : ""}${cleanPoints} pts)` : "";
    const desc = `${reason || "Admin Balance Adjustment"}${cleanAmount === 0 && pointsNote ? pointsNote : ""}`;
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'admin_adjustment', $3, $4)",
      [txId, userId, cleanAmount, desc]
    );

    const res = await pool.query("SELECT id, telegram_id, username, balance_usdt, COALESCE(country_points, 0) as points FROM users WHERE id = $1", [userId]);
    const row = res.rows[0];
    return row
      ? {
          ...row,
          id: Number(row.id),
          balance_usdt: Number(row.balance_usdt) || 0,
          points: Number(row.points) || 0,
        }
      : null;
  },

  adminToggleUserBan: async (userId: number, isBanned: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const val = isBanned === 1 ? 1 : 0;
    const res = await pool.query(
      "UPDATE users SET is_banned = $1 WHERE id = $2 RETURNING id, telegram_id, username, first_name, is_banned",
      [val, userId]
    );
    if (res.rows.length === 0) throw new Error("User not found");
    // Refresh country member counts & points so banned user disappears from country totals too
    await supabaseDB.getCountries();
    return { ...res.rows[0], id: Number(res.rows[0].id), is_banned: Number(res.rows[0].is_banned) === 1 ? 1 : 0 };
  },

  adminGetAllAdmins: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(`
      SELECT * FROM admins
      ORDER BY CASE WHEN role = 'master' THEN 0 WHEN role = 'admin' THEN 1 ELSE 2 END, id ASC
    `);
    return res.rows.map((a: any) => ({ ...a, id: Number(a.id) }));
  },

  adminAddAdmin: async (data: { telegramId: string; role?: string; displayName?: string; addedBy?: string }) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanTgId = String(data.telegramId).trim().replace(/[^\d]/g, "");
    if (!cleanTgId) throw new Error("Invalid Telegram ID: must contain numbers only");
    const role = data.role === "subadmin" ? "subadmin" : "admin";
    let displayName = data.displayName?.trim() || "";
    let username = "";
    const uRes = await pool.query("SELECT username, first_name, last_name FROM users WHERE telegram_id = $1", [cleanTgId]);
    if (uRes.rows[0]) {
      username = uRes.rows[0].username || "";
      if (!displayName) {
        displayName = `${uRes.rows[0].first_name || ""} ${uRes.rows[0].last_name || ""}`.trim() || username || `Admin ${cleanTgId}`;
      }
    } else if (!displayName) {
      displayName = `Admin ${cleanTgId}`;
    }

    const res = await pool.query(
      `INSERT INTO admins (telegram_id, username, display_name, role, added_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (telegram_id) DO UPDATE SET
         role = EXCLUDED.role,
         display_name = EXCLUDED.display_name,
         username = EXCLUDED.username
       RETURNING *`,
      [cleanTgId, username, displayName, role, data.addedBy || "master"]
    );
    return res.rows[0];
  },

  adminUpdateAdminRole: async (id: number, role: string) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM admins WHERE id = $1", [id]);
    const admin = res.rows[0];
    if (!admin) throw new Error("Admin not found");
    if (admin.role === "master" || MASTER_ADMIN_TELEGRAM_IDS.includes(String(admin.telegram_id))) {
      throw new Error("Cannot modify Master Admin defined by code");
    }
    const newRole = role === "subadmin" ? "subadmin" : "admin";
    const upd = await pool.query("UPDATE admins SET role = $1 WHERE id = $2 RETURNING *", [newRole, id]);
    return upd.rows[0];
  },

  adminDeleteAdmin: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM admins WHERE id = $1", [id]);
    const admin = res.rows[0];
    if (!admin) throw new Error("Admin not found");
    if (admin.role === "master" || MASTER_ADMIN_TELEGRAM_IDS.includes(String(admin.telegram_id))) {
      throw new Error("Cannot delete Master Admin defined by code");
    }
    await pool.query("DELETE FROM admins WHERE id = $1", [id]);
    return { id, deleted: true };
  },

  getAllTelegramIds: async (): Promise<string[]> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL");
    return res.rows.map((r: any) => String(r.telegram_id)).filter(Boolean);
  },

  getGuildTelegramIds: async (countryCode: string): Promise<string[]> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      "SELECT DISTINCT telegram_id FROM users WHERE country_code = $1 AND telegram_id IS NOT NULL",
      [countryCode]
    );
    return res.rows.map((r: any) => String(r.telegram_id)).filter(Boolean);
  },

  adminRewardGuild: async (countryCode: string, rewardUsdt: number, reason?: string): Promise<{ rewardedCount: number }> => {
    await ensureSchema();
    const pool = getSupabasePool();
    const amount = Math.round(Number(rewardUsdt) * 100) / 100;
    if (!amount || amount <= 0) return { rewardedCount: 0 };

    const usersRes = await pool.query("SELECT id FROM users WHERE country_code = $1", [countryCode]);
    const desc = reason?.trim() || `Guild Performance Reward (${countryCode.toUpperCase()})`;
    const ts = Date.now();
    for (const row of usersRes.rows) {
      const uid = Number(row.id);
      const txId = `tx_${ts}_guild_${countryCode}_${uid}`;
      await pool.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'guild_reward', $3, $4)",
        [txId, uid, amount, desc]
      );
      await pool.query(
        "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2",
        [amount, uid]
      );
    }
    return { rewardedCount: usersRes.rows.length };
  },

  getMasterAdminIds: (): string[] => MASTER_ADMIN_TELEGRAM_IDS,

  // === WALLET & NFT PROGRAM OPERATIONS ===
  updateUserWallet: async (userId: number, network: "ton" | "evm", address: string | null) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const col = network === "ton" ? "ton_wallet" : "evm_wallet";
    await pool.query(`UPDATE users SET ${col} = $1 WHERE id = $2`, [address ? address.trim() : null, userId]);
    return supabaseDB.getUserById(userId);
  },

  getNfts: async (includeInactive = false) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = includeInactive
      ? await pool.query("SELECT * FROM nfts ORDER BY id ASC")
      : await pool.query("SELECT * FROM nfts WHERE is_active = 1 ORDER BY id ASC");
    return res.rows.map((n: any) => ({
      ...n,
      id: Number(n.id),
      price_ton: Number(n.price_ton) || 0,
      price_usdt: Number(n.price_usdt) || 0,
      max_supply: Number(n.max_supply) || 0,
      minted_count: Number(n.minted_count) || 0,
      is_active: Number(n.is_active) === 0 ? 0 : 1,
    }));
  },

  getNftById: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT * FROM nfts WHERE id = $1", [id]);
    const n = res.rows[0];
    if (!n) return null;
    return {
      ...n,
      id: Number(n.id),
      price_ton: Number(n.price_ton) || 0,
      price_usdt: Number(n.price_usdt) || 0,
      max_supply: Number(n.max_supply) || 0,
      minted_count: Number(n.minted_count) || 0,
      is_active: Number(n.is_active) === 0 ? 0 : 1,
    };
  },

  createNft: async (nft: {
    title: string;
    description?: string;
    image_url: string;
    price_ton: number;
    price_usdt: number;
    rarity?: string;
    max_supply?: number;
  }) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `INSERT INTO nfts (title, description, image_url, price_ton, price_usdt, rarity, max_supply, minted_count, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 1)
       RETURNING *`,
      [
        nft.title.trim(),
        (nft.description || "").trim(),
        nft.image_url.trim(),
        Math.max(0.01, Number(nft.price_ton) || 1.0),
        Math.max(0.1, Number(nft.price_usdt) || 5.0),
        nft.rarity || "Rare",
        Math.max(0, Number(nft.max_supply) || 100),
      ]
    );
    return res.rows[0];
  },

  updateNft: async (
    id: number,
    updates: {
      title?: string;
      description?: string;
      image_url?: string;
      price_ton?: number;
      price_usdt?: number;
      rarity?: string;
      max_supply?: number;
      is_active?: number;
    }
  ) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const existing = await supabaseDB.getNftById(id);
    if (!existing) throw new Error("NFT not found");
    const res = await pool.query(
      `UPDATE nfts SET
         title = $1, description = $2, image_url = $3, price_ton = $4, price_usdt = $5, rarity = $6, max_supply = $7, is_active = $8
       WHERE id = $9
       RETURNING *`,
      [
        updates.title !== undefined ? updates.title.trim() : existing.title,
        updates.description !== undefined ? updates.description.trim() : existing.description,
        updates.image_url !== undefined ? updates.image_url.trim() : existing.image_url,
        updates.price_ton !== undefined ? Math.max(0.01, Number(updates.price_ton)) : existing.price_ton,
        updates.price_usdt !== undefined ? Math.max(0.1, Number(updates.price_usdt)) : existing.price_usdt,
        updates.rarity !== undefined ? updates.rarity : existing.rarity,
        updates.max_supply !== undefined ? Math.max(0, Number(updates.max_supply)) : existing.max_supply,
        updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active,
        id,
      ]
    );
    return res.rows[0];
  },

  deleteNft: async (id: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    await pool.query("DELETE FROM nfts WHERE id = $1", [id]);
    return { deleted: true, id };
  },

  getUserNfts: async (userId: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(
      `SELECT un.*, n.title, n.description, n.image_url, n.rarity
       FROM user_nfts un
       JOIN nfts n ON un.nft_id = n.id
       WHERE un.user_id = $1
       ORDER BY un.purchased_at DESC`,
      [userId]
    );
    return res.rows.map((r: any) => ({
      ...r,
      id: Number(r.id),
      user_id: Number(r.user_id),
      nft_id: Number(r.nft_id),
      purchase_price: Number(r.purchase_price) || 0,
      purchased_at: r.purchased_at ? new Date(r.purchased_at).toISOString() : new Date().toISOString(),
    }));
  },

  getAllNftOwners: async (currentUserId?: number) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(`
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
    `);

    const owners = [];
    for (const r of res.rows) {
      const ownedRes = await pool.query(
        `SELECT n.id, n.title, n.image_url, n.rarity
         FROM user_nfts un
         JOIN nfts n ON un.nft_id = n.id
         WHERE un.user_id = $1
         ORDER BY un.purchased_at DESC`,
        [Number(r.user_id)]
      );
      owners.push({
        user_id: Number(r.user_id),
        name: `${r.first_name || ""} ${r.last_name || ""}`.trim() || (r.username ? `@${r.username}` : `User #${r.user_id}`),
        username: r.username || null,
        country_code: r.country_code || null,
        nft_count: Number(r.nft_count) || 0,
        total_spent_usdt: Number(Number(r.total_spent_usdt || 0).toFixed(2)),
        nfts: ownedRes.rows.map((item: any) => ({ ...item, id: Number(item.id) })),
        is_me: currentUserId ? Number(r.user_id) === Number(currentUserId) : false,
      });
    }
    return owners;
  },

  createNftOrder: async (
    userId: number,
    nftId: number,
    currency: "TON" | "USDT",
    network: "ton" | "bsc",
    walletAddress: string
  ) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const nft = await supabaseDB.getNftById(nftId);
    if (!nft || nft.is_active === 0) throw new Error("NFT is not available for purchase");
    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      throw new Error("This NFT collection is sold out!");
    }

    const amount = currency === "USDT" ? Number(nft.price_usdt) : Number(nft.price_ton);
    const orderId = `nftord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const res = await pool.query(
      `INSERT INTO nft_orders (id, user_id, nft_id, amount, currency, network, wallet_address, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [orderId, userId, nftId, amount, currency, network, walletAddress || null]
    );
    return { order: res.rows[0], nft };
  },

  completeNftOrder: async (
    userId: number,
    orderId: string,
    txHash: string,
    walletAddress: string,
    network: "ton" | "bsc"
  ) => {
    await ensureSchema();
    const pool = getSupabasePool();
    const cleanHash = String(txHash || "").trim();
    if (!cleanHash) throw new Error("Transaction hash / BOC is required to verify payment");

    const orderRes = await pool.query("SELECT * FROM nft_orders WHERE id = $1", [orderId]);
    const order = orderRes.rows[0];
    if (!order) throw new Error("Order not found");
    if (Number(order.user_id) !== Number(userId)) {
      throw new Error("Unauthorized: Order does not belong to this Telegram account");
    }
    if (order.status === "completed") {
      throw new Error("This order has already been completed");
    }

    const dupNft = await pool.query("SELECT id FROM nft_orders WHERE tx_hash = $1 AND id != $2", [cleanHash, orderId]);
    const dupWd = await pool.query("SELECT id FROM withdrawals WHERE fee_tx_hash = $1", [cleanHash]);
    if (dupNft.rows.length > 0 || dupWd.rows.length > 0) {
      throw new Error("Duplicate transaction hash detected. Payment rejected.");
    }

    const nft = await supabaseDB.getNftById(Number(order.nft_id));
    if (!nft) throw new Error("NFT not found");
    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      throw new Error("Sold out before confirmation completed");
    }

    const updOrderRes = await pool.query(
      `UPDATE nft_orders SET status = 'completed', tx_hash = $1, wallet_address = $2, network = $3, completed_at = NOW()
       WHERE id = $4 RETURNING *`,
      [cleanHash, walletAddress, network, orderId]
    );

    const insUserNftRes = await pool.query(
      `INSERT INTO user_nfts (user_id, nft_id, order_id, purchase_price, currency, network, tx_hash, wallet_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [userId, nft.id, orderId, Number(order.amount), order.currency, network, cleanHash, walletAddress]
    );

    await pool.query("UPDATE nfts SET minted_count = minted_count + 1 WHERE id = $1", [nft.id]);
    await supabaseDB.updateUserWallet(userId, network === "ton" ? "ton" : "evm", walletAddress);

    const updatedNft = await supabaseDB.getNftById(nft.id);
    return {
      order: updOrderRes.rows[0],
      nft: updatedNft,
      userNft: insUserNftRes.rows[0],
    };
  },

  getAllNftOrders: async () => {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query(`
      SELECT o.*, n.title as nft_title, n.image_url, n.rarity, u.telegram_id, u.username, u.first_name
      FROM nft_orders o
      JOIN nfts n ON o.nft_id = n.id
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 100
    `);
    return res.rows.map((o: any) => ({
      ...o,
      user_id: Number(o.user_id),
      nft_id: Number(o.nft_id),
      amount: Number(o.amount) || 0,
    }));
  },
};

const rawEnvAdmins = process.env.ADMIN_TELEGRAM_IDS
  ? process.env.ADMIN_TELEGRAM_IDS.split(",").map((s) => s.trim()).filter(Boolean)
  : [];
export const MASTER_ADMIN_TELEGRAM_IDS = rawEnvAdmins;
export const ADMIN_TELEGRAM_IDS = MASTER_ADMIN_TELEGRAM_IDS;

export function isMasterAdmin(telegramId: number | string | null | undefined): boolean {
  if (!telegramId || MASTER_ADMIN_TELEGRAM_IDS.length === 0) return false;
  return MASTER_ADMIN_TELEGRAM_IDS.includes(String(telegramId).trim());
}

export async function isAdminTelegramId(telegramId: number | string | null | undefined): Promise<boolean> {
  if (!telegramId) return false;
  const clean = String(telegramId).trim();
  if (MASTER_ADMIN_TELEGRAM_IDS.length > 0 && MASTER_ADMIN_TELEGRAM_IDS.includes(clean)) return true;
  try {
    await ensureSchema();
    const pool = getSupabasePool();
    const res = await pool.query("SELECT id FROM admins WHERE telegram_id = $1", [clean]);
    return res.rows.length > 0;
  } catch {
    return false;
  }
}
