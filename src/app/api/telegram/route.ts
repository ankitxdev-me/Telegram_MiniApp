import { NextResponse } from "next/server";
import dns from "node:dns";
import { supabaseDB, isAdminTelegramId } from "@/lib/supabaseDb";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

export const dynamic = "force-dynamic";

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const X_HANDLE_URL = process.env.X_HANDLE_URL || "https://x.com/binance";
const YOUTUBE_URL = process.env.YOUTUBE_URL || "https://youtube.com/@thefoundereffect?si=BlNHpBZwOvo5KsrG";
const TELEGRAM_CHANNEL_URL = process.env.TELEGRAM_CHANNEL_URL || "https://t.me/BinanceChristmasNews";

function getBaseUrl(req: Request): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || "https";
  return (process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`).replace(/\/+$/, "");
}

async function callTelegram(method: string, payload: any) {
  if (!BOT_TOKEN) {
    return { ok: false, error: "BOT_TOKEN environment variable is missing" };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

function escapeHtml(str: string) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// GET /api/telegram: Status or configure webhook
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action");
  const baseUrl = getBaseUrl(req);
  const webhookUrl = `${baseUrl}/api/telegram`;

  if (!BOT_TOKEN) {
    return NextResponse.json({
      ok: false,
      error: "BOT_TOKEN is not set in environment variables.",
      baseUrl,
    }, { status: 500 });
  }

  const webhookInfo = await callTelegram("getWebhookInfo", {});
  const currentUrl = webhookInfo?.result?.url || "";

  // If explicit request or webhook is completely missing/different, configure it
  if (action === "setWebhook" || !currentUrl || currentUrl !== webhookUrl) {
    const res = await callTelegram("setWebhook", {
      url: webhookUrl,
      allowed_updates: ["message", "callback_query"],
    });

    const menuRes = await callTelegram("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Open App",
        web_app: { url: baseUrl },
      },
    });

    return NextResponse.json({
      status: res.ok ? "Telegram Webhook Configured Successfully" : "Failed to Configure Webhook",
      ok: res.ok,
      webhookUrl,
      telegram: res,
      menuButton: menuRes,
      previousWebhook: currentUrl || "none",
    });
  }

  return NextResponse.json({
    status: "Telegram Webhook Active",
    ok: true,
    currentWebhook: currentUrl,
    expectedWebhookUrl: webhookUrl,
    baseUrl,
    pendingUpdateCount: webhookInfo?.result?.pending_update_count || 0,
    lastErrorDate: webhookInfo?.result?.last_error_date || null,
    lastErrorMessage: webhookInfo?.result?.last_error_message || null,
  });
}

// POST /api/telegram: Incoming Telegram webhook events
export async function POST(req: Request) {
  try {
    const update = await req.json();

    if (!update || !update.message) {
      return NextResponse.json({ ok: true });
    }

    // Deduplicate Telegram update_id so webhook retries never re-trigger broadcasts or commands
    if (update.update_id) {
      const isNewUpdate = await supabaseDB.claimTelegramUpdateId(Number(update.update_id));
      if (!isNewUpdate) {
        return NextResponse.json({ ok: true, duplicate: true });
      }
    }

    const msg = update.message;
    const text: string = (msg.text || msg.caption || "").trim();
    const chatId = msg.chat.id;
    const from = msg.from;
    const photo = msg.photo;
    const replyMsg = msg.reply_to_message;

    if (!from || !from.id) {
      return NextResponse.json({ ok: true });
    }

    const appUrl = getBaseUrl(req);

    // Broadcast Command (Admin Only) - supports /broadcast, /bc, /b with text, photo with caption, or replying to photo/text
    const isBroadcastCmd = /^\/(broadcast|bc|b)(\s+.*|$)/i.test(text);
    if (isBroadcastCmd) {
      if (!(await isAdminTelegramId(from.id))) {
        await callTelegram("sendMessage", {
          chat_id: chatId,
          text: "⛔ <b>Unauthorized:</b> You do not have administrator permissions to broadcast.",
          parse_mode: "HTML",
        });
        return NextResponse.json({ ok: true });
      }

      let photoFileId: string | null = null;
      let broadcastContent = "";

      // Direct photo upload with /broadcast, /bc, or /b caption
      if (photo && Array.isArray(photo) && photo.length > 0) {
        photoFileId = photo[photo.length - 1].file_id;
        broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, "").trim();
      }
      // Reply to a message (photo or text)
      else if (replyMsg) {
        if (replyMsg.photo && Array.isArray(replyMsg.photo) && replyMsg.photo.length > 0) {
          photoFileId = replyMsg.photo[replyMsg.photo.length - 1].file_id;
          broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, "").trim() || replyMsg.caption || "";
        } else if (replyMsg.text) {
          broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, "").trim() || replyMsg.text;
        }
      }
      // Plain text command: /broadcast <text> or /bc <text> or /b <text>
      else {
        broadcastContent = text.replace(/^\/(broadcast|bc|b)\s*/i, "").trim();
      }

      if (!broadcastContent && !photoFileId) {
        const usageHelp =
          `📢 <b>How to Broadcast via Bot:</b>\n\n` +
          `1️⃣ <b>Photo with Caption:</b>\nSend any photo and write in the caption:\n<code>/b 🎁 Your text here</code> (or <code>/broadcast</code>)\n\n` +
          `2️⃣ <b>Reply to Message:</b>\nReply to any photo or message with:\n<code>/b</code> or <code>/broadcast</code>\n\n` +
          `3️⃣ <b>Text Announcement:</b>\nType:\n<code>/b 🎁 Your message here</code> (or <code>/broadcast</code>)\n\n` +
          `<i>💡 Tip: HTML tags like &lt;b&gt;, &lt;i&gt;, and &lt;a href="..."&gt; are supported.</i>`;

        await callTelegram("sendMessage", {
          chat_id: chatId,
          text: usageHelp,
          parse_mode: "HTML",
        });
        return NextResponse.json({ ok: true });
      }

      const userIds = await supabaseDB.getAllTelegramIds();

      await callTelegram("sendMessage", {
        chat_id: chatId,
        text: `⏳ <b>Broadcast initiated!</b>\n\n👥 Recipient count: <b>${userIds.length} users</b>\n📝 Format: <b>${photoFileId ? "📸 Photo + Caption" : "💬 Text Message"}</b>\n\nPlease wait while delivering...`,
        parse_mode: "HTML",
      });

      const appBtn = {
        inline_keyboard: [
          [
            {
              text: "🚀 Open Christmas Wallet",
              web_app: { url: appUrl },
            },
          ],
        ],
      };

      let sent = 0;
      let failed = 0;
      const BATCH_SIZE = 20;

      for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
        const batch = userIds.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map((tid) => {
            if (photoFileId) {
              return callTelegram("sendPhoto", {
                chat_id: tid,
                photo: photoFileId,
                caption: broadcastContent || undefined,
                parse_mode: "HTML",
                reply_markup: appBtn,
              });
            }
            return callTelegram("sendMessage", {
              chat_id: tid,
              text: broadcastContent,
              parse_mode: "HTML",
              reply_markup: appBtn,
            });
          })
        );

        for (const r of results) {
          if (r.status === "fulfilled" && r.value && r.value.ok) {
            sent++;
          } else {
            failed++;
          }
        }
        if (i + BATCH_SIZE < userIds.length) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }

      await callTelegram("sendMessage", {
        chat_id: chatId,
        text: `✅ <b>Broadcast Completed!</b>\n\n📤 Successfully Sent: <b>${sent}</b>\n❌ Failed / Blocked: <b>${failed}</b>\n👥 Total Users: <b>${userIds.length}</b>`,
        parse_mode: "HTML",
      });
      return NextResponse.json({ ok: true });
    }

    // Promo Code Claim Command: /claim <CODE>
    if (/^\/claim(?:@\w+)?(\s+.*|$)/i.test(text)) {
      const rawCode = text.replace(/^\/claim(?:@\w+)?\s*/i, "").trim();
      const appBtn = {
        inline_keyboard: [
          [
            {
              text: "🚀 Open Christmas Wallet",
              web_app: { url: appUrl },
            },
          ],
        ],
      };

      if (!rawCode) {
        await callTelegram("sendMessage", {
          chat_id: chatId,
          text:
            `🎁 <b>Claim a Promo Code</b>\n\n` +
            `To claim your reward, send:\n` +
            `<code>/claim YOUR_CODE</code>\n\n` +
            `<i>Example:</i> <code>/claim XMAS50</code>`,
          parse_mode: "HTML",
        });
        return NextResponse.json({ ok: true });
      }

      const claimRes = await supabaseDB.claimPromoCode(String(from.id), rawCode);
      if (!claimRes.ok) {
        const title =
          claimRes.reason === "expired"
            ? "❌ <b>Promo Code Expired!</b>"
            : claimRes.reason === "already_claimed"
            ? "⚠️ <b>Already Claimed</b>"
            : claimRes.reason === "not_registered"
            ? "👋 <b>Activate Wallet First</b>"
            : "❌ <b>Invalid Promo Code</b>";

        const bodyText =
          claimRes.reason === "expired"
            ? `All rewards for this promo code have already been claimed or expired.\n\n📢 Keep an eye on our official channel 👉 @BinanceChristmasNews for more promo codes!`
            : escapeHtml(claimRes.error || "Unable to claim promo code.");

        await callTelegram("sendMessage", {
          chat_id: chatId,
          text: `${title}\n\n${bodyText}`,
          parse_mode: "HTML",
          reply_markup: claimRes.reason === "not_registered" ? appBtn : undefined,
        });
        return NextResponse.json({ ok: true });
      }

      await callTelegram("sendMessage", {
        chat_id: chatId,
        text:
          `🎉 <b>Promo Code Claimed!</b>\n\n` +
          `🏷️ <b>Code:</b> <code>${escapeHtml(claimRes.code || rawCode.toUpperCase())}</code>\n` +
          `💰 <b>Reward Added:</b> +${(claimRes.reward_usdt || 0).toFixed(2)} USDT${(claimRes.reward_points || 0) > 0 ? ` (+${claimRes.reward_points} pts)` : ""}\n\n` +
          `<i>Your reward has been added directly to your Christmas Wallet balance!</i> 🚀\n` +
          `📢 <i>Keep an eye on @BinanceChristmasNews for more rewards!</i>`,
        parse_mode: "HTML",
        reply_markup: appBtn,
      });
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/start")) {
      const parts = text.split(" ");
      const ref = parts.length > 1 && parts[1].startsWith("ref_") ? parts[1].replace("ref_", "") : (parts[1] || null);

      const { user } = await supabaseDB.authenticateOrRegister(String(from.id), {
        username: from.username,
        first_name: from.first_name,
        last_name: from.last_name,
        ref: ref || undefined,
      });

      const refStats = await supabaseDB.getReferralStats(user.id);
      const sysSettings = await supabaseDB.getSystemSettings();
      const welcomeBonus = (Number(sysSettings.welcome_bonus_usdt) || 2.0).toFixed(2);
      const prizePool = Number(sysSettings.prize_pool_usdt || 50000).toLocaleString();
      const minWithdraw = (Number(sysSettings.min_withdraw) || 15.0).toFixed(2);
      const refReward = (Number(sysSettings.referral_reward_usdt) || 0.5).toFixed(2);

      const welcomeText =
        `🎄 <b>Welcome to Christmas Wallet, ${escapeHtml(from.first_name || "User")}!</b> 🎅\n\n` +
        `🎁 <b>You received a ${welcomeBonus} USDT Welcome Bonus!</b>\n` +
        `🏆 <b>Grand Prize Pool: ${prizePool} USDT Giveaway</b>\n\n` +
        `Earn real USDT rewards daily, represent your country in the global battle, and withdraw directly to your BEP20 crypto wallet!\n\n` +
        `🌟 <b>Ways to Earn & Win:</b>\n` +
        `• 🌍 <b>Country Guild Battle:</b> Lead your country to #1 on the leaderboard for massive prize pool shares!\n` +
        `• ⚡ <b>Daily Quests & Streaks:</b> Earn free USDT & Country Points every day.\n` +
        `• 👥 <b>Invite Friends:</b> Earn <b>+${refReward} USDT</b> for every active friend.\n` +
        `• 💎 <b>Instant Withdrawal:</b> Cash out to your BEP-20 Trust Wallet / MetaMask (Min: ${minWithdraw} USDT)!\n\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n` +
        `💰 <b>Your Balance:</b> ${(Number(user.balance_usdt) || Number(welcomeBonus)).toFixed(2)} USDT\n` +
        `👥 <b>Your Referrals:</b> ${refStats.referral_count}\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n\n` +
        `👇 <i>Tap <b>Open Christmas Wallet</b> below to start claiming your rewards!</i>`;

      const keyboard = {
        inline_keyboard: [
          [
            {
              text: "🚀 Open Christmas Wallet",
              web_app: { url: appUrl },
            },
          ],
          [
            {
              text: "📢 Official Channel",
              url: TELEGRAM_CHANNEL_URL,
            },
            {
              text: "🐦 Follow on X",
              url: X_HANDLE_URL,
            },
          ],
          [
            {
              text: "▶️ YouTube",
              url: YOUTUBE_URL,
            },
          ],
        ],
      };

      await callTelegram("sendMessage", {
        chat_id: chatId,
        text: welcomeText,
        parse_mode: "HTML",
        reply_markup: keyboard,
      });

      // Also ensure Menu Button is configured
      await callTelegram("setChatMenuButton", {
        chat_id: chatId,
        menu_button: {
          type: "web_app",
          text: "Open App",
          web_app: { url: appUrl },
        },
      });
    } else if (text.startsWith("/help")) {
      await callTelegram("sendMessage", {
        chat_id: chatId,
        text: `Need help? Tap <b>Open App</b> at the bottom left to launch the Mini App or contact support.`,
        parse_mode: "HTML",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[TELEGRAM WEBHOOK ERROR]", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
