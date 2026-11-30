const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('node:dns');
const { Pool } = require('pg');

// Enforce IPv4 DNS resolution for platforms without outbound IPv6 routing
try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {}

// Auto-load .env if DATABASE_URL is not in process.env
if (!process.env.DATABASE_URL && fs.existsSync(path.resolve(__dirname, '../../.env'))) {
  try {
    const envContent = fs.readFileSync(path.resolve(__dirname, '../../.env'), 'utf8');
    for (const line of envContent.split('\n')) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        if (!process.env[key]) process.env[key] = value.trim();
      }
    }
  } catch (e) {}
}

if (!process.env.BOT_TOKEN) {
  console.error("FATAL: BOT_TOKEN is missing. Telegram bot requires BOT_TOKEN environment variable.");
  process.exit(1);
}
const BOT_TOKEN = process.env.BOT_TOKEN;
let MINI_APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.MINI_APP_URL || '';
const X_HANDLE_URL = process.env.X_HANDLE_URL || 'https://x.com/binance';
const YOUTUBE_URL = process.env.YOUTUBE_URL || 'https://youtube.com/@thefoundereffect?si=BlNHpBZwOvo5KsrG';
const TELEGRAM_CHANNEL_URL = process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/BinanceChristmasNews';

// Strict Supabase PostgreSQL Connection (Local SQLite Fallback Disabled)
if (!process.env.DATABASE_URL) {
  console.error("FATAL: DATABASE_URL is missing. Telegram bot connects strictly to Supabase (local fallback disabled).");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  console.warn('[SUPABASE BOT POOL WARNING]', err.message);
});

async function getSystemSettings() {
  try {
    const res = await pool.query(
      "SELECT welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt FROM system_settings WHERE id = 1"
    );
    if (res.rows && res.rows.length > 0) {
      const row = res.rows[0];
      return {
        welcome_bonus_usdt: Number(row.welcome_bonus_usdt) || 2.00,
        referral_reward_usdt: Number(row.referral_reward_usdt) || 0.50,
        min_withdraw_usdt: Number(row.min_withdraw_usdt) || 15.00,
        withdraw_fee_usdt: Number(row.withdraw_fee_usdt) || 0.00,
        prize_pool_usdt: Number(row.prize_pool_usdt) || 50000.00,
      };
    }
  } catch (e) {
    console.warn("[BOT] System settings fetch notice:", e.message);
  }
  return {
    welcome_bonus_usdt: 2.00,
    referral_reward_usdt: 0.50,
    min_withdraw_usdt: 15.00,
    withdraw_fee_usdt: 0.00,
    prize_pool_usdt: 50000.00,
  };
}

async function registerUser(from, ref) {
  const cleanId = String(from.id).trim();

  const userRes = await pool.query("SELECT * FROM users WHERE telegram_id = $1", [cleanId]);
  let user = userRes.rows[0];

  if (!user) {
    const authToken = crypto.randomBytes(32).toString("hex");
    const refCode = `ref_${cleanId}`;
    let referrerId = null;
    let referrerTgId = null;

    if (ref) {
      const cleanRef = String(ref).replace("ref_", "").trim();
      if (cleanRef !== cleanId) {
        const refRes = await pool.query(
          `SELECT id, telegram_id, username, first_name 
           FROM users 
           WHERE telegram_id = $1 OR referral_code = $1 OR referral_code = $2 OR CAST(id AS TEXT) = $1 LIMIT 1`,
          [cleanRef, `ref_${cleanRef}`]
        );
        if (refRes.rows.length > 0) {
          referrerId = refRes.rows[0].id;
          referrerTgId = refRes.rows[0].telegram_id;
        }
      }
    }

    const sysSettings = await getSystemSettings();
    const startingBonus = sysSettings.welcome_bonus_usdt;
    const refReward = sysSettings.referral_reward_usdt;

    const insertRes = await pool.query(
      `INSERT INTO users (telegram_id, username, first_name, last_name, auth_token, balance_usdt, referral_code, referred_by_id, referral_reward_paid)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)
       RETURNING *`,
      [
        cleanId,
        from.username || `user_${cleanId}`,
        from.first_name || 'User',
        from.last_name || '',
        authToken,
        startingBonus,
        refCode,
        referrerId
      ]
    );
    user = insertRes.rows[0];

    // Welcome registration bonus transaction
    const welcomeTxId = `tx_${Date.now()}_welcome_${cleanId}`;
    await pool.query(
      "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'task_reward', $3, 'Welcome Registration Bonus')",
      [welcomeTxId, user.id, startingBonus]
    );

    // Notify referrer if registered via referral link
    if (referrerTgId) {
      const invitedName = from.first_name || (from.username ? `@${from.username}` : `User #${cleanId}`);
      callTelegram('sendMessage', {
        chat_id: referrerTgId,
        text: `🔔 <b>New Referral Registered!</b>\n\nUser <b>${escapeHtml(invitedName)}</b> (@${from.username || cleanId}) joined using your invite link!\n\n⏳ <b>Reward Status: Pending Channel Tasks</b>\nTo receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`,
        parse_mode: 'HTML'
      });
    }

    console.log(`[AUTH] Registered new account on Supabase: ${user.username} (ID: ${user.telegram_id}) with balance ${startingBonus}`);
  } else {
    // If user already existed but had no referrer, link them now if valid ref provided
    if (!user.referred_by_id && ref) {
      const cleanRef = String(ref).replace("ref_", "").trim();
      if (cleanRef !== cleanId) {
        const refRes = await pool.query(
          `SELECT id, telegram_id, username, first_name 
           FROM users 
           WHERE telegram_id = $1 OR referral_code = $1 OR referral_code = $2 OR CAST(id AS TEXT) = $1 LIMIT 1`,
          [cleanRef, `ref_${cleanRef}`]
        );
        if (refRes.rows.length > 0 && refRes.rows[0].id !== user.id) {
          const refUser = refRes.rows[0];
          await pool.query("UPDATE users SET referred_by_id = $1, referral_reward_paid = 0 WHERE id = $2", [refUser.id, user.id]);
          user.referred_by_id = refUser.id;

          const invitedName = from.first_name || (from.username ? `@${from.username}` : `User #${cleanId}`);
          const sysSettings = await getSystemSettings();
          const refReward = sysSettings.referral_reward_usdt;
          callTelegram('sendMessage', {
            chat_id: refUser.telegram_id,
            text: `🔔 <b>New Referral Registered!</b>\n\nUser <b>${escapeHtml(invitedName)}</b> (@${from.username || cleanId}) joined using your invite link!\n\n⏳ <b>Reward Status: Pending Channel Tasks</b>\nTo receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`,
            parse_mode: 'HTML'
          });
        }
      }
    }
  }

  // Live referral count directly from Supabase
  const countRes = await pool.query("SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = $1", [user.id]);
  user.referral_count = countRes.rows[0] ? Number(countRes.rows[0].cnt) : 0;
  user.balance_usdt = Number(user.balance_usdt) || 0.00;

  return user;
}

function callTelegram(method, data = {}) {
  return new Promise((resolve) => {
    const postData = JSON.stringify(data);
    const req = https.request(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch(e) {
          resolve({ ok: false, error: e.message });
        }
      });
    });

    req.on('error', (err) => resolve({ ok: false, error: err.message }));
    req.write(postData);
    req.end();
  });
}

// Configure Menu Button globally
async function initMenuButton() {
  const res = await callTelegram('setChatMenuButton', {
    menu_button: {
      type: 'web_app',
      text: 'Open App',
      web_app: {
        url: MINI_APP_URL
      }
    }
  });
  console.log('[BOT] Menu button configured:', res.ok ? 'SUCCESS' : res.description);
}

// Check if sender is an authorized admin strictly from environment or database
const adminTelegramIds = process.env.ADMIN_TELEGRAM_IDS
  ? process.env.ADMIN_TELEGRAM_IDS.split(',').map(s => s.trim()).filter(Boolean)
  : [];

async function isAdmin(telegramId) {
  if (!telegramId) return false;
  const clean = String(telegramId).trim();
  if (adminTelegramIds.length > 0 && adminTelegramIds.includes(clean)) return true;
  try {
    const res = await pool.query("SELECT id FROM admins WHERE telegram_id = $1", [clean]);
    return res.rows.length > 0;
  } catch (e) {
    return adminTelegramIds.length > 0 && adminTelegramIds.includes(clean);
  }
}

// Long polling loop
let lastUpdateId = 0;

async function pollUpdates() {
  try {
    const res = await callTelegram('getUpdates', {
      offset: lastUpdateId + 1,
      timeout: 25
    });

    if (res.ok && Array.isArray(res.result)) {
      for (const update of res.result) {
        lastUpdateId = update.update_id;
        if (update.message) {
          await handleMessage(update.message);
        }
      }
    }
  } catch(e) {
    console.error('[POLL ERROR]', e.message);
  }

  setTimeout(pollUpdates, 1000);
}

async function handleMessage(msg) {
  const text = (msg.text || msg.caption || '').trim();
  const chatId = msg.chat.id;
  const from = msg.from;
  const photo = msg.photo;
  const replyMsg = msg.reply_to_message;

  console.log(`[MSG] from ${from.username || from.id}: ${text || (photo ? '[Photo]' : '[Media]')}`);

  // Broadcast Command (Admin Only) - supports /broadcast, /bc, /b with text, photo with caption, or replying to photo/text
  const isBroadcastCmd = /^\/(broadcast|bc|b)(\s+.*|$)/i.test(text);
  if (isBroadcastCmd) {
    const isAuthorized = await isAdmin(from.id);
    if (!isAuthorized) {
      await callTelegram('sendMessage', {
        chat_id: chatId,
        text: '⛔ <b>Unauthorized:</b> You do not have administrator permissions to broadcast.',
        parse_mode: 'HTML'
      });
      return;
    }

    let photoFileId = null;
    let broadcastContent = '';

    // Direct photo upload with /broadcast, /bc, or /b caption
    if (photo && Array.isArray(photo) && photo.length > 0) {
      photoFileId = photo[photo.length - 1].file_id;
      broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, '').trim();
    }
    // Reply to a message (photo or text)
    else if (replyMsg) {
      if (replyMsg.photo && Array.isArray(replyMsg.photo) && replyMsg.photo.length > 0) {
        photoFileId = replyMsg.photo[replyMsg.photo.length - 1].file_id;
        broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, '').trim() || replyMsg.caption || '';
      } else if (replyMsg.text) {
        broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, '').trim() || replyMsg.text;
      }
    }
    // Plain text command: /broadcast <text> or /bc <text> or /b <text>
    else {
      broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, '').trim();
    }

    if (!broadcastContent && !photoFileId) {
      const usageHelp =
        `📢 <b>How to Broadcast via Bot:</b>\n\n` +
        `1️⃣ <b>Photo with Caption:</b>\nSend any photo and write in the caption:\n<code>/b 🎁 Your text here</code> (or <code>/broadcast</code>)\n\n` +
        `2️⃣ <b>Reply to Message:</b>\nReply to any photo or message with:\n<code>/b</code> or <code>/broadcast</code>\n\n` +
        `3️⃣ <b>Text Announcement:</b>\nType:\n<code>/b 🎁 Your message here</code> (or <code>/broadcast</code>)\n\n` +
        `<i>💡 Tip: HTML tags like &lt;b&gt;, &lt;i&gt;, and &lt;a href="..."&gt; are supported.</i>`;

      await callTelegram('sendMessage', {
        chat_id: chatId,
        text: usageHelp,
        parse_mode: 'HTML'
      });
      return;
    }

    const userRes = await pool.query("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL");
    const userIds = userRes.rows.map(r => r.telegram_id).filter(Boolean);

    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: `⏳ <b>Broadcast initiated!</b>\n\n👥 Recipient count: <b>${userIds.length} users</b>\n📝 Format: <b>${photoFileId ? '📸 Photo + Caption' : '💬 Text Message'}</b>\n\nPlease wait while delivering...`,
      parse_mode: 'HTML'
    });

    const appBtn = {
      inline_keyboard: [
        [
          {
            text: '🚀 Open Christmas Wallet',
            web_app: { url: MINI_APP_URL }
          }
        ]
      ]
    };

    let sent = 0;
    let failed = 0;

    for (const tid of userIds) {
      try {
        let res;
        if (photoFileId) {
          res = await callTelegram('sendPhoto', {
            chat_id: tid,
            photo: photoFileId,
            caption: broadcastContent || undefined,
            parse_mode: 'HTML',
            reply_markup: appBtn
          });
        } else {
          res = await callTelegram('sendMessage', {
            chat_id: tid,
            text: broadcastContent,
            parse_mode: 'HTML',
            reply_markup: appBtn
          });
        }

        if (res && res.ok) {
          sent++;
        } else {
          failed++;
        }
      } catch (err) {
        failed++;
      }
      await new Promise(r => setTimeout(r, 35));
    }

    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: `✅ <b>Broadcast Completed!</b>\n\n📤 Successfully Sent: <b>${sent}</b>\n❌ Failed / Blocked: <b>${failed}</b>\n👥 Total Users: <b>${userIds.length}</b>`,
      parse_mode: 'HTML'
    });
    return;
  }

  if (text.startsWith('/start')) {
    const parts = text.split(' ');
    const ref = parts.length > 1 && parts[1].startsWith('ref_') ? parts[1].replace('ref_', '') : null;

    // Register user in Supabase
    const user = await registerUser(from, ref);
    const sysSettings = await getSystemSettings();
    const welcomeBonus = (Number(sysSettings.welcome_bonus_usdt) || 2.0).toFixed(2);
    const prizePool = Number(sysSettings.prize_pool_usdt || 50000).toLocaleString();
    const minWithdraw = (Number(sysSettings.min_withdraw_usdt) || 15.0).toFixed(2);
    const refReward = (Number(sysSettings.referral_reward_usdt) || 0.5).toFixed(2);

    const welcomeText = 
      `🎄 <b>Welcome to Christmas Wallet, ${escapeHtml(from.first_name || 'User')}!</b> 🎅\n\n` +
      `🎁 <b>You received a ${welcomeBonus} USDT Welcome Bonus!</b>\n` +
      `🏆 <b>Grand Prize Pool: ${prizePool} USDT Giveaway</b>\n\n` +
      `Earn real USDT rewards daily, represent your country in the global battle, and withdraw directly to your BEP20 crypto wallet!\n\n` +
      `🌟 <b>Ways to Earn & Win:</b>\n` +
      `• 🌍 <b>Country Guild Battle:</b> Lead your country to #1 on the leaderboard for massive prize pool shares!\n` +
      `• ⚡ <b>Daily Quests & Streaks:</b> Earn free USDT & Country Points every day.\n` +
      `• 👥 <b>Invite Friends:</b> Earn <b>+${refReward} USDT</b> for every active friend.\n` +
      `• 💎 <b>Instant Withdrawal:</b> Cash out to your BEP-20 Trust Wallet / MetaMask (Min: ${minWithdraw} USDT)!\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `💰 <b>Your Balance:</b> ${user.balance_usdt.toFixed(2)} USDT\n` +
      `👥 <b>Your Referrals:</b> ${user.referral_count}\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n\n` +
      `👇 <i>Tap <b>Open Christmas Wallet</b> below to start claiming your rewards!</i>`;

    const keyboard = {
      inline_keyboard: [
        [
          {
            text: '🚀 Open Christmas Wallet',
            web_app: { url: MINI_APP_URL }
          }
        ],
        [
          {
            text: '📢 Official Channel',
            url: TELEGRAM_CHANNEL_URL
          },
          {
            text: '🐦 Follow on X',
            url: X_HANDLE_URL
          }
        ],
        [
          {
            text: '▶️ YouTube',
            url: YOUTUBE_URL
          }
        ]
      ]
    };

    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: welcomeText,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else if (text.startsWith('/help')) {
    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: `Need help? Tap <b>Open App</b> at the bottom left to launch the Mini App or contact support.`,
      parse_mode: 'HTML'
    });
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

(async () => {
  console.log('=== STARTING TELEGRAM BOT POLLER (SUPABASE STRICT) ===');
  let me = null;
  while (!me || !me.ok) {
    try {
      me = await callTelegram('getMe');
      if (me && me.ok) {
        console.log(`Logged in as @${me.result.username} (${me.result.first_name})`);
        // Clear any old webhook so long-polling can receive messages cleanly
        try {
          await callTelegram('deleteWebhook');
        } catch (e) {}
        if (MINI_APP_URL) await initMenuButton();
        console.log('Listening for incoming messages & /start commands...');
        pollUpdates();
        break;
      }
    } catch (e) {
      console.warn('Network error during login, retrying in 3s...');
    }
    await new Promise(r => setTimeout(r, 3000));
  }
})();
