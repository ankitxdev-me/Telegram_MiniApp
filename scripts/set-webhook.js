/**
 * Telegram Webhook Configuration Utility
 * Usage: node scripts/set-webhook.js [DOMAIN_URL]
 * Example: node scripts/set-webhook.js https://christmas-wallet.onrender.com
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// Read BOT_TOKEN from environment or fallback
const envPath = path.resolve(__dirname, '../.env');
let envVars = {};
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) envVars[match[1].trim()] = match[2].trim();
  });
}

const BOT_TOKEN = process.env.BOT_TOKEN || envVars.BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error("ERROR: BOT_TOKEN is required. Set it in .env or environment variables.");
  process.exit(1);
}

function callTelegram(method, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname: 'api.telegram.org',
      port: 443,
      path: `/bot${BOT_TOKEN}/${method}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { resolve({ ok: false, error: data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  const targetUrl = process.argv[2] || process.env.NEXT_PUBLIC_APP_URL || envVars.NEXT_PUBLIC_APP_URL;

  console.log('==============================================');
  console.log('   TELEGRAM WEBHOOK CONFIGURATION UTILITY     ');
  console.log('==============================================');

  const me = await callTelegram('getMe', {});
  if (!me.ok) {
    console.error('❌ Failed to connect to Telegram with BOT_TOKEN:', me);
    process.exit(1);
  }
  console.log(`🤖 Bot Verified: @${me.result.username} (${me.result.first_name})`);

  if (!targetUrl) {
    console.log('\n⚠️ No target URL provided.');
    console.log('Checking current webhook status...\n');
    const info = await callTelegram('getWebhookInfo', {});
    console.log('Current Webhook Info:', JSON.stringify(info.result, null, 2));
    console.log('\nTo set a new webhook, run:');
    console.log('node scripts/set-webhook.js https://your-domain.onrender.com');
    return;
  }

  const cleanBase = targetUrl.replace(/\/+$/, '');
  const webhookUrl = `${cleanBase}/api/telegram`;

  console.log(`\nSetting Telegram Webhook to: ${webhookUrl}`);
  const setRes = await callTelegram('setWebhook', {
    url: webhookUrl,
    allowed_updates: ['message', 'callback_query']
  });

  if (setRes.ok) {
    console.log('✅ Webhook successfully configured on Telegram!');
  } else {
    console.error('❌ Webhook configuration failed:', setRes);
  }

  console.log(`\nConfiguring Bot Menu Button to open Mini App: ${cleanBase}`);
  const menuRes = await callTelegram('setChatMenuButton', {
    menu_button: {
      type: 'web_app',
      text: 'Open App',
      web_app: { url: cleanBase }
    }
  });

  if (menuRes.ok) {
    console.log('✅ Telegram "Open App" menu button successfully configured!');
  } else {
    console.warn('⚠️ Menu button configuration notice:', menuRes);
  }

  console.log('\nVerification of Webhook Info:');
  const info = await callTelegram('getWebhookInfo', {});
  console.log(JSON.stringify(info.result, null, 2));
  console.log('\n🎉 ALL DONE! Your Telegram bot is now running in 100% Serverless Webhook mode.');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
