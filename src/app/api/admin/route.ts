import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseDB, isAdminTelegramId, isMasterAdmin, verifyTelegramAuth } from "@/lib/supabaseDb";
import { verifyBotIsChannelAdmin } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || "";
const MASTER_ADMIN_CODE = (process.env.MASTER_ADMIN_CODE || process.env.ADMIN_SECRET_KEY || "").trim();

function isValidMasterCode(code?: string | null): boolean {
  if (!code || !MASTER_ADMIN_CODE) return false;
  const cleanBuf = Buffer.from(String(code).trim(), "utf8");
  const masterBuf = Buffer.from(MASTER_ADMIN_CODE, "utf8");
  if (cleanBuf.length !== masterBuf.length) return false;
  return crypto.timingSafeEqual(cleanBuf, masterBuf);
}

async function verifyAdmin(req: Request, body?: any, searchParams?: URLSearchParams): Promise<{ ok: boolean; adminId?: string; requiresMasterCode?: boolean; error?: string }> {
  const clientIp = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown";

  const providedAdminKey = req.headers.get("x-admin-key") || body?.adminKey || body?.adminCode || searchParams?.get("adminKey") || searchParams?.get("adminCode");
  const hasMasterCode = isValidMasterCode(providedAdminKey);

  if (hasMasterCode) {
    console.log(`[ADMIN ACCESS] Master Admin Code verified from IP: ${clientIp}`);
    return { ok: true, adminId: "master_code" };
  }

  let tgId: string | null = null;
  const sessionToken = req.headers.get("x-session-token") || searchParams?.get("token") || body?.sessionToken;
  if (sessionToken) {
    const user = await supabaseDB.getUserBySession(sessionToken);
    if (user && (await isAdminTelegramId(user.telegram_id))) {
      tgId = String(user.telegram_id);
    }
  }

  if (!tgId) {
    const initData = req.headers.get("x-telegram-init-data") || body?.initData;
    if (initData && BOT_TOKEN) {
      const authResult = verifyTelegramAuth(initData, BOT_TOKEN);
      if (authResult.isValid && authResult.user && (await isAdminTelegramId(String(authResult.user.id)))) {
        tgId = String(authResult.user.id);
      }
    }
  }

  // If user is recognized in admin list but has NOT yet provided the Master Admin Code:
  if (tgId) {
    if (!hasMasterCode) {
      console.warn(`[ADMIN ACCESS GATED] Admin user ${tgId} must provide Master Admin Code from IP: ${clientIp}`);
      return {
        ok: false,
        adminId: tgId,
        requiresMasterCode: true,
        error: "Master Admin Code required to authenticate administrative privileges."
      };
    }
    return { ok: true, adminId: tgId };
  }

  // REJECT ALL UNVERIFIED REQUESTS
  console.warn(`[ADMIN ACCESS DENIED] Unauthorized access attempt to /api/admin from IP: ${clientIp}`);
  return { ok: false, error: "Unauthorized access: Admin authentication required" };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const verification = await verifyAdmin(req, null, searchParams);

    if (!verification.ok) {
      return NextResponse.json(
        { ok: false, requiresMasterCode: verification.requiresMasterCode, error: verification.error || "Unauthorized access: Admin only" },
        { status: verification.requiresMasterCode ? 401 : 403 }
      );
    }

    const tab = searchParams.get("tab") || "stats";

    if (tab === "stats") {
      const stats = await supabaseDB.getAdminStats();
      return NextResponse.json({ ok: true, stats });
    }

    if (tab === "settings" || tab === "system_settings") {
      const settings = await supabaseDB.getSystemSettings();
      return NextResponse.json({ ok: true, settings });
    }

    if (tab === "streak" || tab === "streak_config") {
      const config = await supabaseDB.getStreakConfig();
      return NextResponse.json({ ok: true, config });
    }

    if (tab === "tasks") {
      const [tasks, settings] = await Promise.all([
        supabaseDB.adminGetAllTasks(),
        supabaseDB.getSystemSettings(),
      ]);
      return NextResponse.json({ ok: true, tasks, settings });
    }

    if (tab === "withdrawals") {
      const status = searchParams.get("status") || "all";
      const withdrawals = await supabaseDB.adminGetAllWithdrawals(status);
      return NextResponse.json({ ok: true, withdrawals });
    }

    if (tab === "users") {
      const search = searchParams.get("search") || "";
      const users = await supabaseDB.adminGetAllUsers(search);
      return NextResponse.json({ ok: true, users });
    }

    if (tab === "user_details") {
      const targetId = Number(searchParams.get("userId") || 0);
      if (!targetId) {
        return NextResponse.json({ ok: false, error: "User ID is required" }, { status: 400 });
      }
      const details = await supabaseDB.adminGetUserDetails(targetId);
      return NextResponse.json({ ok: true, details });
    }

    if (tab === "admins") {
      const admins = await supabaseDB.adminGetAllAdmins();
      return NextResponse.json({ ok: true, admins, masterAdmins: supabaseDB.getMasterAdminIds() });
    }

    if (tab === "nfts") {
      const nfts = await supabaseDB.getNfts(true);
      const orders = await supabaseDB.getAllNftOrders();
      return NextResponse.json({ ok: true, nfts, orders });
    }

    if (tab === "promos") {
      const promos = await supabaseDB.adminGetPromos();
      return NextResponse.json({ ok: true, promos });
    }

    if (tab === "broadcast") {
      const [userIds, countries] = await Promise.all([
        supabaseDB.getAllTelegramIds(),
        supabaseDB.getCountries(),
      ]);
      const activeGuilds = countries.filter((c: any) => c.members > 0);
      return NextResponse.json({
        ok: true,
        totalUsers: userIds.length,
        guilds: activeGuilds,
        botUsername: "ChristmasWalletBot",
      });
    }

    if (tab === "mod_notifications") {
      const [notifications, countries] = await Promise.all([
        supabaseDB.adminGetModNotifications(),
        supabaseDB.getCountries(),
      ]);
      const activeGuilds = countries.filter((c: any) => c.members > 0);
      return NextResponse.json({ ok: true, notifications, guilds: activeGuilds });
    }

    if (tab === "guild_chat") {
      const countryCode = searchParams.get("countryCode") || "";
      if (!countryCode) {
        return NextResponse.json({ ok: false, error: "countryCode is required" }, { status: 400 });
      }
      const chat = await supabaseDB.adminGetGuildChat(countryCode);
      return NextResponse.json({ ok: true, chat });
    }

    return NextResponse.json({ ok: false, error: "Invalid tab" }, { status: 400 });
  } catch (err: any) {
    console.error("Admin API GET error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // 0. Dedicated Endpoint: Master Admin Passcode / Key Verification
    if (action === "verify_master_code") {
      const { code } = body;
      if (isValidMasterCode(code)) {
        return NextResponse.json({ ok: true, verified: true, message: "Master authorization granted" });
      }
      return NextResponse.json({ ok: false, error: "Invalid Master Admin Code. Access denied." }, { status: 401 });
    }

    const verification = await verifyAdmin(req, body);

    if (!verification.ok) {
      return NextResponse.json(
        { ok: false, requiresMasterCode: verification.requiresMasterCode, error: verification.error || "Unauthorized access: Admin only" },
        { status: verification.requiresMasterCode ? 401 : 403 }
      );
    }

    console.log(`[ADMIN ACTION] Executing action: "${action}" authorized for: ${verification.adminId}`);

    // 1. Task Operations
    if (action === "check_channel_admin") {
      const channel = body.channel || "";
      if (!channel) {
        return NextResponse.json({ ok: false, error: "Please enter a channel link or username (@channel)" }, { status: 400 });
      }
      const check = await verifyBotIsChannelAdmin(channel);
      return NextResponse.json(check);
    }

    if (action === "create_task") {
      const task = body.task || {};
      if (task.mode === "join") {
        const channel = task.url?.trim() || "";
        if (!channel) {
          return NextResponse.json({ ok: false, error: "Channel or Group link is required for 'join' task." }, { status: 400 });
        }
        const check = await verifyBotIsChannelAdmin(channel);
        if (!check.ok) {
          return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
        }
      }
      const newTask = await supabaseDB.adminCreateTask(task);
      return NextResponse.json({ ok: true, task: newTask });
    }

    if (action === "update_task") {
      const task = body.task || {};
      if (task.mode === "join") {
        const channel = task.url?.trim() || "";
        if (!channel) {
          return NextResponse.json({ ok: false, error: "Channel or Group link is required for 'join' task." }, { status: 400 });
        }
        const check = await verifyBotIsChannelAdmin(channel);
        if (!check.ok) {
          return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
        }
      }
      const updated = await supabaseDB.adminUpdateTask(Number(body.id), task);
      return NextResponse.json({ ok: true, task: updated });
    }

    if (action === "toggle_task") {
      try {
        const updated = await supabaseDB.adminToggleTaskActive(Number(body.id), body.is_active !== undefined ? Number(body.is_active) : 1);
        return NextResponse.json({ ok: true, task: updated });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "delete_task") {
      try {
        await supabaseDB.adminDeleteTask(Number(body.id));
        return NextResponse.json({ ok: true, message: "Task deleted successfully" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    // 1.5 Promo Code Management (Admin Only)
    if (action === "create_promo") {
      try {
        const promo = await supabaseDB.adminCreatePromo({
          code: String(body.code || ""),
          reward_usdt: Number(body.reward_usdt) || 0,
          reward_points: body.reward_points !== undefined ? Number(body.reward_points) : 0,
          max_claims: body.max_claims !== undefined ? Number(body.max_claims) : 50,
        });
        return NextResponse.json({ ok: true, promo, message: `Promo code ${promo.code} created!` });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "toggle_promo") {
      try {
        const promo = await supabaseDB.adminTogglePromo(Number(body.id), body.is_active !== undefined ? Number(body.is_active) : 1);
        return NextResponse.json({ ok: true, promo });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "delete_promo") {
      try {
        await supabaseDB.adminDeletePromo(Number(body.id));
        return NextResponse.json({ ok: true, message: "Promo code deleted" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    // 2. Daily Streak Configuration Operation
    if (action === "update_streak_config") {
      const dailyRewardUsdt = Math.max(0, Number(body.daily_reward_usdt) || 0.20);
      const day7RewardUsdt = Math.max(0, Number(body.day7_reward_usdt) || 2.00);
      const rewardPoints = Math.max(0, parseInt(String(body.reward_points)) || 5);

      const updated = await supabaseDB.updateStreakConfig(dailyRewardUsdt, day7RewardUsdt, rewardPoints);
      return NextResponse.json({ ok: true, config: updated, message: "Streak settings updated successfully" });
    }

    // 2.5 System Settings Operation (Welcome bonus, referral reward, min withdrawal, prize pool, withdrawal toggle, wallets)
    if (action === "update_settings" || action === "update_system_settings") {
      const updated = await supabaseDB.updateSystemSettings({
        welcome_bonus_usdt: body.welcome_bonus_usdt !== undefined ? Number(body.welcome_bonus_usdt) : undefined,
        referral_reward_usdt: body.referral_reward_usdt !== undefined ? Number(body.referral_reward_usdt) : undefined,
        referral_reward_points: body.referral_reward_points !== undefined ? Number(body.referral_reward_points) : undefined,
        min_withdraw: body.min_withdraw !== undefined ? Number(body.min_withdraw) : (body.min_withdraw_usdt !== undefined ? Number(body.min_withdraw_usdt) : undefined),
        withdraw_fee: body.withdraw_fee !== undefined ? Number(body.withdraw_fee) : (body.withdraw_fee_usdt !== undefined ? Number(body.withdraw_fee_usdt) : undefined),
        ton_withdraw_fee: body.ton_withdraw_fee !== undefined ? Number(body.ton_withdraw_fee) : undefined,
        prize_pool_usdt: body.prize_pool_usdt !== undefined ? Number(body.prize_pool_usdt) : undefined,
        withdrawals_enabled: body.withdrawals_enabled !== undefined ? body.withdrawals_enabled : undefined,
        campaign_withdrawals_enabled: body.campaign_withdrawals_enabled !== undefined ? body.campaign_withdrawals_enabled : undefined,
        withdraw_window_ends_at: body.withdraw_window_ends_at !== undefined ? (body.withdraw_window_ends_at ? Number(body.withdraw_window_ends_at) : null) : undefined,
        withdraw_paused_message: body.withdraw_paused_message !== undefined ? String(body.withdraw_paused_message) : undefined,
        admin_ton_wallet: body.admin_ton_wallet !== undefined ? String(body.admin_ton_wallet) : undefined,
        admin_evm_wallet: body.admin_evm_wallet !== undefined ? String(body.admin_evm_wallet) : undefined,
        ton_price_usd: body.ton_price_usd !== undefined ? Number(body.ton_price_usd) : undefined,
        startup_notice_enabled: body.startup_notice_enabled !== undefined ? body.startup_notice_enabled : undefined,
        startup_notice_title: body.startup_notice_title !== undefined ? String(body.startup_notice_title) : undefined,
        startup_notice_body: body.startup_notice_body !== undefined ? String(body.startup_notice_body) : undefined,
      });
      return NextResponse.json({ ok: true, settings: updated, message: "System settings updated successfully" });
    }

    // 2.6 NFT Management Operations (Admin Only)
    if (action === "create_nft") {
      const { title, description, image_url, price_ton, price_usdt, rarity, max_supply } = body;
      if (!title || !image_url) {
        return NextResponse.json({ ok: false, error: "NFT title and image URL are required" }, { status: 400 });
      }
      const nft = await supabaseDB.createNft({
        title,
        description,
        image_url,
        price_ton: Number(price_ton) || 1.0,
        price_usdt: Number(price_usdt) || 5.0,
        rarity: rarity || "Rare",
        max_supply: max_supply !== undefined ? Number(max_supply) : 100,
      });
      return NextResponse.json({ ok: true, nft, message: "NFT created successfully" });
    }

    if (action === "update_nft") {
      const { id, title, description, image_url, price_ton, price_usdt, rarity, max_supply, is_active } = body;
      if (!id) {
        return NextResponse.json({ ok: false, error: "NFT ID is required" }, { status: 400 });
      }
      const nft = await supabaseDB.updateNft(Number(id), {
        title,
        description,
        image_url,
        price_ton: price_ton !== undefined ? Number(price_ton) : undefined,
        price_usdt: price_usdt !== undefined ? Number(price_usdt) : undefined,
        rarity,
        max_supply: max_supply !== undefined ? Number(max_supply) : undefined,
        is_active: is_active !== undefined ? Number(is_active) : undefined,
      });
      return NextResponse.json({ ok: true, nft, message: "NFT updated successfully" });
    }

    if (action === "delete_nft") {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ ok: false, error: "NFT ID is required" }, { status: 400 });
      }
      await supabaseDB.deleteNft(Number(id));
      return NextResponse.json({ ok: true, message: "NFT deleted successfully" });
    }

    // 3. Withdrawal Operations
    if (action === "withdrawal_action") {
      const result = await supabaseDB.adminUpdateWithdrawal(body.id, body.status, body.tx_hash);
      return NextResponse.json({ ok: true, result });
    }

    // 3. User Balance & Points Adjustment (Strictly Master Admin Only)
    if (action === "adjust_balance") {
      if (!isMasterAdmin(verification.adminId) && verification.adminId !== "master_code" && verification.adminId !== "secret_key") {
        return NextResponse.json({ ok: false, error: "Forbidden: Only Master Admin can adjust balances" }, { status: 403 });
      }
      const amount = Number(body.amount) || 0;
      const points = Math.trunc(Number(body.points) || 0);
      if (amount === 0 && points === 0) {
        return NextResponse.json({ ok: false, error: "Enter a non-zero USDT amount or points adjustment" }, { status: 400 });
      }
      const result = await supabaseDB.adminAdjustUserBalance(Number(body.user_id), amount, body.reason, points);
      return NextResponse.json({ ok: true, user: result });
    }

    if (action === "ban_user") {
      const updated = await supabaseDB.adminToggleUserBan(Number(body.user_id), Number(body.is_banned) === 1 ? 1 : 0);
      return NextResponse.json({
        ok: true,
        user: updated,
        message: updated.is_banned === 1 ? "User permanently banned & removed from leaderboards" : "User unbanned",
      });
    }

    if (action === "send_guild_mod_message") {
      const msg = await supabaseDB.adminSendGuildModMessage(String(body.countryCode || ""), String(body.message || ""));
      return NextResponse.json({ ok: true, message: msg });
    }

    if (action === "resolve_mod_notification") {
      await supabaseDB.adminResolveModNotification(
        body.id ? Number(body.id) : undefined,
        body.countryCode ? String(body.countryCode) : undefined
      );
      return NextResponse.json({ ok: true });
    }

    // 4. Telegram Broadcast (Modern fetch with batching and optional photo)
    if (action === "broadcast") {
      const text = body.message;
      if (!text || typeof text !== "string") {
        return NextResponse.json({ ok: false, error: "Message text is required" }, { status: 400 });
      }

      if (!BOT_TOKEN) {
        return NextResponse.json({ ok: false, error: "BOT_TOKEN is not configured on server" }, { status: 500 });
      }

      const photoUrl = body.photoUrl?.trim() || "";
      const targetCountry = body.countryCode && body.countryCode !== "all" ? String(body.countryCode) : null;
      const guildRewardUsdt = Math.max(0, Number(body.guildRewardUsdt) || 0);
      const guildRewardReason = body.guildRewardReason ? String(body.guildRewardReason) : undefined;

      let rewardedGuildUsers = 0;
      if (targetCountry && guildRewardUsdt > 0) {
        if (!isMasterAdmin(verification.adminId) && verification.adminId !== "master_code" && verification.adminId !== "secret_key") {
          return NextResponse.json({ ok: false, error: "Forbidden: Only Master Admin can distribute guild USDT rewards" }, { status: 403 });
        }
        const rewardRes = await supabaseDB.adminRewardGuild(targetCountry, guildRewardUsdt, guildRewardReason);
        rewardedGuildUsers = rewardRes.rewardedCount;
      }

      const userIds = targetCountry
        ? await supabaseDB.getGuildTelegramIds(targetCountry)
        : await supabaseDB.getAllTelegramIds();
      let sentCount = 0;
      let failCount = 0;

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://christmas-wallet.onrender.com";
      const replyMarkup = {
        inline_keyboard: [
          [
            {
              text: "🚀 Open Christmas Wallet",
              web_app: { url: appUrl },
            },
          ],
        ],
      };

      // Broadcast asynchronously in chunks of 20 with small delay to prevent rate limits
      const BATCH_SIZE = 20;
      for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
        const batch = userIds.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async (tgId) => {
            try {
              const endpoint = photoUrl ? "sendPhoto" : "sendMessage";
              const payload: any = {
                chat_id: tgId,
                parse_mode: "HTML",
                reply_markup: replyMarkup,
              };
              if (photoUrl) {
                payload.photo = photoUrl;
                payload.caption = text;
              } else {
                payload.text = text;
              }

              const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${endpoint}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              const resData = await res.json();
              if (resData.ok) {
                sentCount++;
              } else {
                failCount++;
              }
            } catch {
              failCount++;
            }
          })
        );
        if (i + BATCH_SIZE < userIds.length) {
          await new Promise((r) => setTimeout(r, 60));
        }
      }

      return NextResponse.json({
        ok: true,
        sent: sentCount,
        failed: failCount,
        total: userIds.length,
      });
    }

    // 5. Admin & Team Management (Strictly Master Admin Only)
    if (action === "add_admin") {
      if (!isMasterAdmin(verification.adminId) && verification.adminId !== "master_code" && verification.adminId !== "secret_key") {
        return NextResponse.json({ ok: false, error: "Forbidden: Only Master Admin can add administrators" }, { status: 403 });
      }
      const { targetTelegramId, role, displayName } = body;
      if (!targetTelegramId) {
        return NextResponse.json({ ok: false, error: "Telegram ID is required" }, { status: 400 });
      }
      try {
        const admin = await supabaseDB.adminAddAdmin({
          telegramId: targetTelegramId,
          role: role || "admin",
          displayName,
          addedBy: String(body.telegramId || "master"),
        });
        return NextResponse.json({ ok: true, admin, message: `Admin access granted to Telegram ID ${targetTelegramId}` });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "update_admin_role") {
      if (!isMasterAdmin(verification.adminId) && verification.adminId !== "master_code" && verification.adminId !== "secret_key") {
        return NextResponse.json({ ok: false, error: "Forbidden: Only Master Admin can modify administrator roles" }, { status: 403 });
      }
      const { id, role } = body;
      if (!id || !role) {
        return NextResponse.json({ ok: false, error: "Admin ID and role are required" }, { status: 400 });
      }
      try {
        const updated = await supabaseDB.adminUpdateAdminRole(Number(id), role);
        return NextResponse.json({ ok: true, admin: updated, message: "Admin role updated successfully" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "delete_admin") {
      if (!isMasterAdmin(verification.adminId) && verification.adminId !== "master_code" && verification.adminId !== "secret_key") {
        return NextResponse.json({ ok: false, error: "Forbidden: Only Master Admin can remove administrators" }, { status: 403 });
      }
      const { id } = body;
      if (!id) {
        return NextResponse.json({ ok: false, error: "Admin ID is required" }, { status: 400 });
      }
      try {
        const result = await supabaseDB.adminDeleteAdmin(Number(id));
        return NextResponse.json({ ok: true, result, message: "Admin removed successfully" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("Admin API POST error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
