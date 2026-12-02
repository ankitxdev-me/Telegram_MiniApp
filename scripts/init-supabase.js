const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const dns = require('node:dns');
const { DatabaseSync } = require('node:sqlite');

try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {}

const SUPABASE_URL = process.env.DATABASE_URL;
if (!SUPABASE_URL) {
  console.error('ERROR: DATABASE_URL environment variable is required.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: SUPABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function init() {
  console.log('Connecting to Supabase...');
  const client = await pool.connect();
  try {
    console.log('Creating tables if they do not exist...');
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

      ALTER TABLE users ADD COLUMN IF NOT EXISTS ton_wallet TEXT DEFAULT NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS evm_wallet TEXT DEFAULT NULL;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_paid_usdt NUMERIC(12, 2) DEFAULT 0;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_tx_hash TEXT DEFAULT NULL;
      ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS fee_network TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS withdrawals_enabled INT DEFAULT 1;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_ton_wallet TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS admin_evm_wallet TEXT DEFAULT NULL;
      ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS ton_price_usd NUMERIC(10, 4) DEFAULT 5.00;
    `);
    console.log('Tables created successfully.');

    // Seed default countries if empty
    const countryRes = await client.query('SELECT COUNT(*) as cnt FROM countries');
    if (parseInt(countryRes.rows[0].cnt, 10) === 0) {
      console.log('Seeding countries...');
      const countries = [
        ['in', 'India'], ['us', 'United States'], ['ru', 'Russia'], ['ng', 'Nigeria'],
        ['br', 'Brazil'], ['id', 'Indonesia'], ['vn', 'Vietnam'], ['ph', 'Philippines'],
        ['de', 'Germany'], ['gb', 'United Kingdom']
      ];
      for (const [code, name] of countries) {
        await client.query('INSERT INTO countries (code, name, members, points) VALUES ($1, $2, 0, 0) ON CONFLICT DO NOTHING', [code, name]);
      }
    }

    // Seed default tasks if empty
    const taskRes = await client.query('SELECT COUNT(*) as cnt FROM tasks');
    if (parseInt(taskRes.rows[0].cnt, 10) === 0) {
      console.log('Seeding tasks...');
      const initialTasks = [
        [101, "Follow Official Telegram Channel", "daily", 0.25, 5, "link", "https://t.me/ChristmasWalletBot", "Join our official media channel for updates", 0, 1, 0, 1],
        [102, "Follow & Retweet on X", "daily", 0.30, 5, "link", "https://x.com", "Support us on X (Twitter)", 0, 1, 0, 1],
        [103, "Watch Short Ads", "daily", 0.10, 5, "ad", null, "Watch short video ads to earn unlimited USDT", 0, 0, 1, 1],
        [104, "Join Country Guild", "special", 0.50, 5, "guild", null, "Join a country guild to earn this reward", 0, 1, 1, 1],
        [105, "Visit Sponsors", "partner", 0.20, 5, "popup", null, "Visit sponsor partner offer to earn rewards instantly", 0, 0, 1, 1],
        [106, "Watch Video Ads", "daily", 0.20, 5, "ad", null, "Watch sponsored video ads to earn 0.20 USDT", 0, 0, 1, 1],
        [107, "Join Official Airdrop Pro", "special", 0.50, 5, "join", "@officialAirdropPro", "Mandatory channel - join to qualify for referral & daily rewards", 0, 1, 1, 1],
        [108, "Join Airdrop Disclaimer", "special", 0.50, 5, "join", "@AirdropDisclaimer", "Mandatory disclaimer channel - join to qualify for referral & daily rewards", 0, 1, 1, 1],
        [109, "Join Airdrop Presents", "special", 0.50, 5, "join", "@Airdrop_Presents", "Mandatory announcements channel - join to qualify for referral & daily rewards", 0, 1, 1, 1],
      ];
      for (const t of initialTasks) {
        await client.query(
          `INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT (id) DO NOTHING`,
          t
        );
      }
    }

    // Seed master admin strictly if ADMIN_TELEGRAM_IDS is configured
    if (process.env.ADMIN_TELEGRAM_IDS) {
      const envAdminId = process.env.ADMIN_TELEGRAM_IDS.split(',')[0].trim();
      if (envAdminId) {
        await client.query(`
          INSERT INTO admins (telegram_id, username, display_name, role, added_by)
          VALUES ($1, 'master_admin', 'Master Admin', 'master', 'env')
          ON CONFLICT (telegram_id) DO NOTHING;
        `, [envAdminId]);
      }
    }

    // Seed streak config
    await client.query(`
      INSERT INTO streak_config (id, daily_reward_usdt, day7_reward_usdt, reward_points)
      VALUES (1, 0.20, 2.00, 5)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Migrate any users from local SQLite to Supabase if local sqlite exists
    const sqlitePath = path.resolve(__dirname, '../data/christmas_wallet.sqlite');
    const oldSqlitePath = path.resolve(__dirname, '../data/country_wallet.sqlite');
    const dbFile = fs.existsSync(sqlitePath) ? sqlitePath : (fs.existsSync(oldSqlitePath) ? oldSqlitePath : null);

    if (dbFile) {
      console.log(`Checking local SQLite data from ${path.basename(dbFile)} to migrate to Supabase...`);
      const sdb = new DatabaseSync(dbFile);
      const localUsers = sdb.prepare("SELECT * FROM users").all();
      console.log(`Found ${localUsers.length} local user(s).`);

      for (const u of localUsers) {
        await client.query(`
          INSERT INTO users (id, telegram_id, username, first_name, last_name, auth_token, balance_usdt, country_code, country_name, country_rank, country_points, streak, completed_days, last_checkin_date, referral_code, referral_reward_paid)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
          ON CONFLICT (telegram_id) DO UPDATE SET
            balance_usdt = EXCLUDED.balance_usdt,
            country_code = EXCLUDED.country_code,
            country_name = EXCLUDED.country_name,
            streak = EXCLUDED.streak,
            completed_days = EXCLUDED.completed_days,
            last_checkin_date = EXCLUDED.last_checkin_date
        `, [
          u.id, u.telegram_id, u.username, u.first_name, u.last_name, u.auth_token,
          u.balance_usdt, u.country_code, u.country_name, u.country_rank, u.country_points,
          u.streak, u.completed_days, u.last_checkin_date, u.referral_code, u.referral_reward_paid || 0
        ]);
      }

      // Sync transactions
      const localTxs = sdb.prepare("SELECT * FROM transactions").all();
      for (const tx of localTxs) {
        await client.query(`
          INSERT INTO transactions (id, user_id, type, amount_usdt, description)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (id) DO NOTHING
        `, [tx.id, tx.user_id, tx.type, tx.amount_usdt, tx.description]);
      }
      console.log(`Migrated ${localTxs.length} transaction(s).`);

      // Sync tasks
      const localTasks = sdb.prepare("SELECT * FROM tasks").all();
      for (const t of localTasks) {
        await client.query(`
          INSERT INTO tasks (id, title, category, reward_usdt, reward_points, mode, url, description, max_ads, total_links, is_system, is_active)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (id) DO UPDATE SET
            reward_usdt = EXCLUDED.reward_usdt,
            reward_points = EXCLUDED.reward_points,
            is_active = EXCLUDED.is_active,
            title = EXCLUDED.title,
            url = EXCLUDED.url
        `, [t.id, t.title, t.category, t.reward_usdt, t.reward_points, t.mode, t.url, t.description, t.max_ads, t.total_links, t.is_system, t.is_active]);
      }
      console.log(`Migrated/updated tasks.`);

      // Sync system settings
      try {
        const localSettings = sdb.prepare("SELECT * FROM system_settings WHERE id = 1").get();
        if (localSettings) {
          await client.query(`
            INSERT INTO system_settings (id, welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt, updated_at)
            VALUES (1, $1, $2, $3, $4, $5, NOW())
            ON CONFLICT (id) DO UPDATE SET
              welcome_bonus_usdt = EXCLUDED.welcome_bonus_usdt,
              referral_reward_usdt = EXCLUDED.referral_reward_usdt,
              min_withdraw_usdt = EXCLUDED.min_withdraw_usdt,
              withdraw_fee_usdt = EXCLUDED.withdraw_fee_usdt,
              prize_pool_usdt = EXCLUDED.prize_pool_usdt,
              updated_at = NOW()
          `, [
            Number(localSettings.welcome_bonus_usdt) || 2.00,
            Number(localSettings.referral_reward_usdt) || 0.50,
            Number(localSettings.min_withdraw_usdt) || 15.00,
            Number(localSettings.withdraw_fee_usdt) || 0.00,
            Number(localSettings.prize_pool_usdt) || 50000.00
          ]);
          console.log(`Migrated system settings to Supabase.`);
        }
      } catch (err) {
        console.warn('System settings migration notice:', err.message);
      }

      // Reset sequences
      await client.query(`SELECT setval('users_id_seq', COALESCE((SELECT MAX(id)+1 FROM users), 1), false);`);
    }

    console.log('✅ Supabase database is 100% INITIALIZED and SYNCHRONIZED!');
  } finally {
    client.release();
    await pool.end();
  }
}

init().catch(err => {
  console.error('Initialization error:', err);
  process.exit(1);
});
