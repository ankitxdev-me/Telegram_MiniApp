const https = require('https');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const BOT_TOKEN = process.env.BOT_TOKEN || '';
let MINI_APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.MINI_APP_URL || '';
const X_HANDLE_URL = process.env.X_HANDLE_URL || 'https://x.com/binance';
const YOUTUBE_URL = process.env.YOUTUBE_URL || 'https://youtube.com/@thefoundereffect?si=BlNHpBZwOvo5KsrG';
const TELEGRAM_CHANNEL_URL = process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/BinanceChristmasNews';

// SQLite Store
const dataDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');

const sqlitePath = path.join(dataDir, 'christmas_wallet.sqlite');
let sqliteDB = null;
function getSqlite() {
  if (!sqliteDB) {
    try {
      sqliteDB = new DatabaseSync(sqlitePath);
      sqliteDB.exec("PRAGMA journal_mode = WAL;");
      sqliteDB.exec("PRAGMA busy_timeout = 5000;");
    } catch(e) {
      console.warn("Bot sqlite init warning:", e.message);
    }
  }
  return sqliteDB;
}

function getSystemSettings() {
  try {
    const sdb = getSqlite();
    const row = sdb.prepare("SELECT welcome_bonus_usdt, referral_reward_usdt, min_withdraw_usdt, withdraw_fee_usdt, prize_pool_usdt FROM system_settings WHERE id = 1").get();
    if (row) {
      return {
        welcome_bonus_usdt: Number(row.welcome_bonus_usdt) || 2.00,
        referral_reward_usdt: Number(row.referral_reward_usdt) || 0.50,
        min_withdraw_usdt: Number(row.min_withdraw_usdt) || 15.00,
        withdraw_fee_usdt: Number(row.withdraw_fee_usdt) || 0.00,
        prize_pool_usdt: Number(row.prize_pool_usdt) || 50000.00,
      };
    }
  } catch (e) {}
  return {
    welcome_bonus_usdt: 2.00,
    referral_reward_usdt: 0.50,
    min_withdraw_usdt: 15.00,
    withdraw_fee_usdt: 0.00,
    prize_pool_usdt: 50000.00,
  };
}

function registerUser(from, ref) {
  const sdb = getSqlite();
  const cleanId = String(from.id).trim();

  let user = sdb.prepare("SELECT * FROM users WHERE telegram_id = ?").get(cleanId);

  if (!user) {
    const authToken = crypto.randomBytes(32).toString("hex");
    const refCode = `ref_${cleanId}`;
    let referrerId = null;
    let referrerTgId = null;

    if (ref) {
      const cleanRef = String(ref).replace("ref_", "").trim();
      if (cleanRef !== cleanId) {
        const refUser = sdb.prepare(`
          SELECT id, telegram_id, username, first_name 
          FROM users 
          WHERE telegram_id = ? OR referral_code = ? OR referral_code = ? OR CAST(id AS TEXT) = ?
        `).get(cleanRef, cleanRef, `ref_${cleanRef}`, cleanRef);

        if (refUser) {
          referrerId = refUser.id;
          referrerTgId = refUser.telegram_id;
        }
      }
    }

    const sysSettings = getSystemSettings();
    const startingBonus = sysSettings.welcome_bonus_usdt;
    const refReward = sysSettings.referral_reward_usdt;

    sdb.prepare(`
      INSERT INTO users (telegram_id, username, first_name, last_name, auth_token, balance_usdt, referral_code, referred_by_id, referral_reward_paid)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      cleanId,
      from.username || `user_${cleanId}`,
      from.first_name || 'User',
      from.last_name || '',
      authToken,
      startingBonus,
      refCode,
      referrerId
    );

    user = sdb.prepare("SELECT * FROM users WHERE telegram_id = ?").get(cleanId);

    // Welcome registration bonus transaction
    const welcomeTxId = `tx_${Date.now()}_welcome_${cleanId}`;
    sdb.prepare("INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES (?, ?, 'task_reward', ?, 'Welcome Registration Bonus')")
      .run(welcomeTxId, user.id, startingBonus);

    // Notify referrer if registered via referral link
    if (referrerTgId) {
      const invitedName = from.first_name || (from.username ? `@${from.username}` : `User #${cleanId}`);
      callTelegram('sendMessage', {
        chat_id: referrerTgId,
        text: `🔔 <b>New Referral Registered!</b>\n\nUser <b>${escapeHtml(invitedName)}</b> (@${from.username || cleanId}) joined using your invite link!\n\n⏳ <b>Reward Status: Pending Channel Tasks</b>\nTo receive your <b>+${refReward.toFixed(2)} USDT</b> reward, your referral must join all required Telegram channels in the app.`,
        parse_mode: 'HTML'
      });
    }

    console.log(`[AUTH] Registered new account: ${user.username} (ID: ${user.telegram_id}) with balance ${startingBonus}`);
  } else {
    // If user already existed but had no referrer, link them now if valid ref provided
    if (!user.referred_by_id && ref) {
      const cleanRef = String(ref).replace("ref_", "").trim();
      if (cleanRef !== cleanId) {
        const refUser = sdb.prepare(`
          SELECT id, telegram_id, username, first_name 
          FROM users 
          WHERE telegram_id = ? OR referral_code = ? OR referral_code = ? OR CAST(id AS TEXT) = ?
        `).get(cleanRef, cleanRef, `ref_${cleanRef}`, cleanRef);

        if (refUser && refUser.id !== user.id) {
          sdb.prepare("UPDATE users SET referred_by_id = ?, referral_reward_paid = 0 WHERE id = ?").run(refUser.id, user.id);
          user.referred_by_id = refUser.id;

          const invitedName = from.first_name || (from.username ? `@${from.username}` : `User #${cleanId}`);
          const sysSettings = getSystemSettings();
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

  // Live referral count directly from SQLite
  const countRow = sdb.prepare("SELECT COUNT(*) as cnt FROM users WHERE referred_by_id = ?").get(user.id);
  user.referral_count = countRow ? countRow.cnt : 0;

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

// Check if sender is an authorized admin
const adminTelegramIds = process.env.ADMIN_TELEGRAM_IDS
  ? process.env.ADMIN_TELEGRAM_IDS.split(',').map(s => s.trim()).filter(Boolean)
  : ['5778962075'];

function isAdmin(telegramId) {
  if (!telegramId) return false;
  const clean = String(telegramId).trim();
  if (adminTelegramIds.includes(clean)) return true;
  try {
    const sdb = getSqlite();
    const row = sdb.prepare("SELECT id FROM admins WHERE telegram_id = ?").get(clean);
    return Boolean(row);
  } catch (e) {
    return adminTelegramIds.includes(clean);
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
    if (!isAdmin(from.id)) {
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

    const sdb = getSqlite();
    const rows = sdb.prepare("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL").all();
    const userIds = rows.map(r => r.telegram_id).filter(Boolean);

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

    // Register user in database
    const user = registerUser(from, ref);
    const sysSettings = getSystemSettings();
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
  console.log('=== STARTING TELEGRAM BOT POLLER ===');
  let me = null;
  while (!me || !me.ok) {
    try {
      me = await callTelegram('getMe');
      if (me && me.ok) {
        console.log(`Logged in as @${me.result.username} (${me.result.first_name})`);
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

