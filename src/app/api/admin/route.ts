import { NextResponse } from "next/server";
import { sqliteDB, isAdminTelegramId, verifyTelegramAuth } from "@/lib/sqlite";
import { syncSystemSettingsToSupabase } from "@/lib/supabaseSync";
import { verifyBotIsChannelAdmin } from "@/lib/telegram";
import https from "https";

export const dynamic = "force-dynamic";

const BOT_TOKEN = "8655825920:AAEmnVbajA4Z3rgVpWp0HgNUTrIFN-HVrVI";

function verifyAdmin(req: Request, body?: any, searchParams?: URLSearchParams): boolean {
  // 1. Session token verification (must belong to an active, verified admin in database)
  const sessionToken = req.headers.get("x-session-token") || searchParams?.get("token") || body?.sessionToken;
  if (sessionToken) {
    const user = sqliteDB.getUserBySession(sessionToken);
    if (user && isAdminTelegramId(user.telegram_id)) {
      return true;
    }
  }

  // 2. Telegram cryptographic HMAC-SHA256 signature verification
  const initData = req.headers.get("x-telegram-init-data") || body?.initData;
  if (initData) {
    const authResult = verifyTelegramAuth(initData, BOT_TOKEN);
    if (authResult.isValid && authResult.user && isAdminTelegramId(String(authResult.user.id))) {
      return true;
    }
  }

  // 3. Direct server-to-server bot call with token secret only
  const authHeader = req.headers.get("x-telegram-auth-secret");
  if (authHeader && authHeader === BOT_TOKEN) {
    return true;
  }

  // REJECT ALL UNVERIFIED REQUESTS - ZERO FALLBACK, NO QUERY PARAM BYPASS
  return false;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    if (!verifyAdmin(req, null, searchParams)) {
      return NextResponse.json({ ok: false, error: "Unauthorized access: Admin only" }, { status: 403 });
    }

    const tab = searchParams.get("tab") || "stats";

    if (tab === "stats") {
      const stats = sqliteDB.getAdminStats();
      return NextResponse.json({ ok: true, stats });
    }

    if (tab === "settings" || tab === "system_settings") {
      const settings = sqliteDB.getSystemSettings();
      return NextResponse.json({ ok: true, settings });
    }

    if (tab === "streak" || tab === "streak_config") {
      const config = sqliteDB.getStreakConfig();
      return NextResponse.json({ ok: true, config });
    }

    if (tab === "tasks") {
      const tasks = sqliteDB.adminGetAllTasks();
      return NextResponse.json({ ok: true, tasks });
    }

    if (tab === "withdrawals") {
      const status = searchParams.get("status") || "all";
      const withdrawals = sqliteDB.adminGetAllWithdrawals(status);
      return NextResponse.json({ ok: true, withdrawals });
    }

    if (tab === "users") {
      const search = searchParams.get("search") || "";
      const users = sqliteDB.adminGetAllUsers(search);
      return NextResponse.json({ ok: true, users });
    }

    if (tab === "admins") {
      const admins = sqliteDB.adminGetAllAdmins();
      return NextResponse.json({ ok: true, admins, masterAdmins: ["5778962075"] });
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

    if (!verifyAdmin(req, body)) {
      return NextResponse.json({ ok: false, error: "Unauthorized access: Admin only" }, { status: 403 });
    }

    const { action } = body;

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
      const newTask = sqliteDB.adminCreateTask(task);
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
      const updated = sqliteDB.adminUpdateTask(Number(body.id), task);
      return NextResponse.json({ ok: true, task: updated });
    }

    if (action === "toggle_task") {
      try {
        const updated = sqliteDB.adminToggleTaskActive(Number(body.id), body.is_active !== undefined ? Number(body.is_active) : 1);
        return NextResponse.json({ ok: true, task: updated });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "delete_task") {
      try {
        sqliteDB.adminDeleteTask(Number(body.id));
        return NextResponse.json({ ok: true, message: "Task deleted successfully" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    // 2. Daily Streak Configuration Operation
    if (action === "update_streak_config") {
      const dailyRewardUsdt = Math.max(0, Number(body.daily_reward_usdt) || 0.20);
      const day7RewardUsdt = Math.max(0, Number(body.day7_reward_usdt) || 2.00);
      const rewardPoints = Math.max(0, parseInt(String(body.reward_points)) || 5);

      const updated = sqliteDB.updateStreakConfig(dailyRewardUsdt, day7RewardUsdt, rewardPoints);
      return NextResponse.json({ ok: true, config: updated, message: "Streak settings updated successfully" });
    }

    // 2.5 System Settings Operation (Welcome bonus, referral reward, min withdrawal, prize pool)
    if (action === "update_settings" || action === "update_system_settings") {
      const updated = sqliteDB.updateSystemSettings({
        welcome_bonus_usdt: body.welcome_bonus_usdt !== undefined ? Number(body.welcome_bonus_usdt) : undefined,
        referral_reward_usdt: body.referral_reward_usdt !== undefined ? Number(body.referral_reward_usdt) : undefined,
        min_withdraw: body.min_withdraw !== undefined ? Number(body.min_withdraw) : (body.min_withdraw_usdt !== undefined ? Number(body.min_withdraw_usdt) : undefined),
        withdraw_fee: body.withdraw_fee !== undefined ? Number(body.withdraw_fee) : (body.withdraw_fee_usdt !== undefined ? Number(body.withdraw_fee_usdt) : undefined),
        prize_pool_usdt: body.prize_pool_usdt !== undefined ? Number(body.prize_pool_usdt) : undefined,
      });
      syncSystemSettingsToSupabase(updated).catch(() => {});
      return NextResponse.json({ ok: true, settings: updated, message: "System settings updated successfully" });
    }

    // 3. Withdrawal Operations
    if (action === "withdrawal_action") {
      const result = sqliteDB.adminUpdateWithdrawal(body.id, body.status, body.tx_hash);
      return NextResponse.json({ ok: true, result });
    }

    // 3. User Balance Adjustment
    if (action === "adjust_balance") {
      const result = sqliteDB.adminAdjustUserBalance(Number(body.user_id), Number(body.amount), body.reason);
      return NextResponse.json({ ok: true, user: result });
    }

    // 4. Telegram Broadcast
    if (action === "broadcast") {
      const text = body.message;
      if (!text || typeof text !== "string") {
        return NextResponse.json({ ok: false, error: "Message text is required" }, { status: 400 });
      }

      const users = sqliteDB.adminGetBroadcastList();
      let sentCount = 0;
      let failCount = 0;

      // Broadcast asynchronously without blocking too long
      const broadcastPromises = users.slice(0, 50).map(async (u) => {
        try {
          const postData = JSON.stringify({
            chat_id: u.telegram_id,
            text,
            parse_mode: "HTML",
          });

          await new Promise<void>((resolve) => {
            const botReq = https.request(
              `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Content-Length": Buffer.byteLength(postData),
                },
              },
              (res) => {
                if (res.statusCode === 200) sentCount++;
                else failCount++;
                resolve();
              }
            );
            botReq.on("error", () => {
              failCount++;
              resolve();
            });
            botReq.write(postData);
            botReq.end();
          });
        } catch {
          failCount++;
        }
      });

      await Promise.all(broadcastPromises);

      return NextResponse.json({
        ok: true,
        sent: sentCount,
        failed: failCount,
        total: users.length,
      });
    }

    // 5. Admin & Team Management
    if (action === "add_admin") {
      const { targetTelegramId, role, displayName } = body;
      if (!targetTelegramId) {
        return NextResponse.json({ ok: false, error: "Telegram ID is required" }, { status: 400 });
      }
      try {
        const admin = sqliteDB.adminAddAdmin({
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
      const { id, role } = body;
      if (!id || !role) {
        return NextResponse.json({ ok: false, error: "Admin ID and role are required" }, { status: 400 });
      }
      try {
        const updated = sqliteDB.adminUpdateAdminRole(Number(id), role);
        return NextResponse.json({ ok: true, admin: updated, message: "Admin role updated successfully" });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "delete_admin") {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ ok: false, error: "Admin ID is required" }, { status: 400 });
      }
      try {
        const result = sqliteDB.adminDeleteAdmin(Number(id));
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
