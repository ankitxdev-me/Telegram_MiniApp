import { NextResponse } from "next/server";
import { sqliteDB, isAdminTelegramId, verifyTelegramAuth, ensureHydrated } from "@/lib/sqlite";
import { verifyUserJoinedChannel } from "@/lib/telegram";
import { syncUserToSupabase, syncTransactionToSupabase, syncWithdrawalToSupabase } from "@/lib/supabaseSync";

export const dynamic = "force-dynamic";

function formatUserForClient(dbUser: any, countries?: any[]) {
  if (!dbUser) return null;
  const list = countries || sqliteDB.getCountries();
  const countryObj = list.find((c: any) => c.code === dbUser.country_code);
  const refStats = sqliteDB.getReferralStats(dbUser.id);

  return {
    id: dbUser.id,
    telegram_id: dbUser.telegram_id,
    username: dbUser.username || `user_${dbUser.telegram_id}`,
    first_name: dbUser.first_name || "User",
    last_name: dbUser.last_name || "",
    balance_usdt: Number(dbUser.balance_usdt) || 0,
    country: dbUser.country_code
      ? {
          code: dbUser.country_code,
          name: dbUser.country_name || countryObj?.name || "",
          rank: countryObj?.rank || 1,
          members: countryObj?.members || 1,
          points: countryObj?.points || dbUser.country_points || 0,
        }
      : null,
    streak: dbUser.streak || 0,
    completed_days: dbUser.completed_days || 0,
    referral_link: `https://t.me/ChristmasWalletBot?start=${dbUser.referral_code || "ref_" + dbUser.telegram_id}`,
    referral_count: refStats.referral_count,
    referral_earned: refStats.referral_earned,
    is_admin: isAdminTelegramId(dbUser.telegram_id),
    ton_wallet: dbUser.ton_wallet || null,
    evm_wallet: dbUser.evm_wallet || null,
  };
}

function getStandardPayload(targetUserId: number, updatedUser?: any) {
  const user = updatedUser || sqliteDB.getUserById(targetUserId);
  if (user) {
    syncUserToSupabase(user).catch(() => {});
  }
  const countries = sqliteDB.getCountries();
  const guildMembers = user?.country_code ? sqliteDB.getGuildMembers(user.country_code, targetUserId) : [];
  const tasks = sqliteDB.getUserTasks(targetUserId);
  const transactions = sqliteDB.getUserTransactions(targetUserId);
  const withdrawals = sqliteDB.getUserWithdrawals(targetUserId);
  const referralStats = sqliteDB.getReferralStats(targetUserId);
  const globalLeaderboard = sqliteDB.getGlobalLeaderboard(targetUserId);
  const countryLeaderboard = sqliteDB.getCountryLeaderboard(user?.country_code || "in", targetUserId);
  const nfts = sqliteDB.getNfts(false);
  const userNfts = sqliteDB.getUserNfts(targetUserId);
  const nftOwners = sqliteDB.getAllNftOwners(targetUserId);

  return {
    user: formatUserForClient(user, countries),
    countries,
    guildMembers,
    tasks,
    transactions,
    withdrawals,
    referralStats,
    globalLeaderboard,
    countryLeaderboard,
    nfts,
    userNfts,
    nftOwners,
    settings: sqliteDB.getSystemSettings(),
  };
}

export async function POST(req: Request) {
  try {
    await ensureHydrated();
    const body = await req.json();
    const { action, userId, telegramId, sessionToken, data } = body;

    const BOT_TOKEN = process.env.BOT_TOKEN || "";

    let targetUserId = 0;
    if (sessionToken) {
      const user = sqliteDB.getUserBySession(sessionToken);
      if (!user) {
        return NextResponse.json({ ok: false, requireTelegram: true, error: "Invalid or expired session. Please launch from Telegram." }, { status: 401 });
      }
      targetUserId = user.id;
    } else if (body.initData && BOT_TOKEN) {
      const authResult = verifyTelegramAuth(body.initData, BOT_TOKEN);
      if (authResult.isValid && authResult.user) {
        const tgId = String(authResult.user.id);
        const user = sqliteDB.getUserByTelegramId(tgId);
        if (user) {
          targetUserId = user.id;
        } else {
          const reg = await sqliteDB.authenticateOrRegister(tgId, {
            username: authResult.user.username,
            first_name: authResult.user.first_name,
            last_name: authResult.user.last_name,
          });
          targetUserId = reg.user.id;
        }
      }
    }

    if (!targetUserId) {
      return NextResponse.json({
        ok: false,
        requireTelegram: true,
        error: "Access Denied: Please open this Mini App directly inside Telegram via @ChristmasWalletBot.",
      }, { status: 403 });
    }

    if (action === "reset") {
      const user = sqliteDB.getUserById(targetUserId);
      if (!user || !isAdminTelegramId(user.telegram_id)) {
        return NextResponse.json({ ok: false, error: "Unauthorized: Admin only" }, { status: 403 });
      }
      sqliteDB.resetAllToZero();
      return NextResponse.json({ ok: true, message: "All user activities and rankings reset to zero." });
    }

    if (action === "sync_balance") {
      // Security: Server database is the sole source of truth for balances & stats.
      return NextResponse.json({
        ok: true,
        ...getStandardPayload(targetUserId),
      });
    }

    if (action === "checkin") {
      const user = sqliteDB.getUserById(targetUserId);
      if (!user) {
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }

      // Check if user is still an active member of all mandatory channels
      const tgId = user.telegram_id || (telegramId ? String(telegramId) : null);
      if (tgId && /^\d+$/.test(String(tgId))) {
        const mandatoryTasks = sqliteDB.getTasks().filter((t: any) => t.mode === "join" && t.url && (t.is_active === 1 || t.is_active === null));
        const missingChannels: Array<{ id: number; title: string; url: string; joinUrl: string }> = [];

        for (const task of mandatoryTasks) {
          const check = await verifyUserJoinedChannel(task.url, tgId);
          if (!check.isMember) {
            // Re-enable the task in database so the user can re-join and verify!
            sqliteDB.updateUserTask(targetUserId, task.id, "available", 0, 0);

            let cleanUrl = (task.url || "").trim();
            let joinUrl = cleanUrl;
            if (cleanUrl.startsWith("@")) {
              joinUrl = `https://t.me/${cleanUrl.replace("@", "")}`;
            } else if (!cleanUrl.startsWith("http")) {
              joinUrl = `https://t.me/${cleanUrl}`;
            }

            missingChannels.push({
              id: task.id,
              title: task.title,
              url: task.url,
              joinUrl,
            });
          } else {
            // User is confirmed member! Keep state marked as done
            sqliteDB.updateUserTask(targetUserId, task.id, "done", 0, 1);

            // AUTO-REWARD: If not already rewarded for this task, reward user immediately
            const existingTx = sqliteDB.getUserTransactions(targetUserId).find(
              (t: any) => t.type === "task_reward" && t.description === task.title
            );
            if (!existingTx) {
              const rewardUsdt = Number(task.reward_usdt) || 0.20;
              const rewardPoints = Number(task.reward_points) || 5;
              if (rewardUsdt > 0) {
                sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
              }
              if (rewardPoints > 0) {
                sqliteDB.addPoints(targetUserId, rewardPoints);
              }
            }
          }
        }

        if (missingChannels.length === 0) {
          // All mandatory channels completed - check & award referrer if applicable
          await sqliteDB.checkAndAwardReferralReward(targetUserId);
        }

        if (missingChannels.length > 0) {
          const updatedTasks = sqliteDB.getUserTasks(targetUserId);
          return NextResponse.json({
            ok: false,
            requireMandatoryChannels: true,
            missingChannels,
            tasks: updatedTasks,
            error: missingChannels.length === 1
              ? `To claim daily rewards, you must be a member of "${missingChannels[0].title}".`
              : `To claim daily rewards, you must be a member of all ${missingChannels.length} official channels.`,
          }, { status: 403 });
        }
      }

      try {
        const result = sqliteDB.claimDailyCheckin(targetUserId);
        return NextResponse.json({
          ok: true,
          result,
          ...getStandardPayload(targetUserId),
        });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "task") {
      const { taskId } = data || {};
      if (!taskId) {
        return NextResponse.json({ ok: false, error: "Task ID is required" }, { status: 400 });
      }

      const task = sqliteDB.getTaskById(Number(taskId));
      if (!task) {
        return NextResponse.json({ ok: false, error: "Task not found" }, { status: 404 });
      }

      if (task.is_active === 0) {
        return NextResponse.json({ ok: false, error: "This task is currently inactive." }, { status: 400 });
      }

      const currentUser = sqliteDB.getUserById(targetUserId);
      if (!currentUser) {
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }

      // Check current task completion state
      const userTasks = sqliteDB.getUserTasks(targetUserId);
      const existingUt = userTasks.find((ut: any) => ut.id === task.id);

      // Telegram channel join tasks must go through verify_telegram_join
      if (task.mode === "join") {
        return NextResponse.json({
          ok: false,
          error: "Mandatory channel tasks require official membership verification.",
        }, { status: 400 });
      }

      // Country Guild task (mode === "guild" or ID 104)
      if (task.mode === "guild" || task.id === 104) {
        if (!currentUser.country_code) {
          return NextResponse.json({
            ok: false,
            error: "You must join a country guild before claiming this reward!",
            requireCountry: true,
          }, { status: 400 });
        }

        // STRICT CHECK: Reward can only be claimed ONCE
        if (existingUt && (existingUt.user_state === "done" || existingUt.state === "done")) {
          return NextResponse.json({
            ok: false,
            error: "Country guild reward has already been claimed!",
          }, { status: 400 });
        }

        // Award reward strictly from database configuration
        const rewardUsdt = Number(task.reward_usdt) || 0.50;
        const rewardPoints = Number(task.reward_points) || 5;

        sqliteDB.updateUserTask(targetUserId, task.id, "done", 0, 1);
        if (rewardUsdt > 0) {
          sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title || "Join Country Guild");
        }
        if (rewardPoints > 0) {
          sqliteDB.addPoints(targetUserId, rewardPoints);
        }
        await sqliteDB.checkAndAwardReferralReward(targetUserId);
      } else if (task.mode === "link" || task.mode === "social") {
        // One-time link / social tasks
        if (existingUt && (existingUt.user_state === "done" || existingUt.state === "done")) {
          return NextResponse.json({
            ok: false,
            error: "This task reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0.25;
        const rewardPoints = Number(task.reward_points) || 5;

        sqliteDB.updateUserTask(targetUserId, task.id, "done", 0, 1);
        if (rewardUsdt > 0) {
          sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          sqliteDB.addPoints(targetUserId, rewardPoints);
        }
        await sqliteDB.checkAndAwardReferralReward(targetUserId);
      } else if (task.mode === "ad" || task.mode === "popup") {
        // Ads & Sponsor Visits (unlimited or bounded by max_ads)
        const currentAds = Number(existingUt?.ads_done) || 0;
        if (task.max_ads && Number(task.max_ads) > 0 && currentAds >= Number(task.max_ads)) {
          return NextResponse.json({
            ok: false,
            error: "Maximum daily limit reached for this task.",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || (task.mode === "popup" ? 0.20 : 0.10);
        const rewardPoints = Number(task.reward_points) || 5;

        sqliteDB.updateUserTask(targetUserId, task.id, "available", currentAds + 1, 0);
        if (rewardUsdt > 0) {
          sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          sqliteDB.addPoints(targetUserId, rewardPoints);
        }
      } else {
        // Default tasks
        if (existingUt && (existingUt.user_state === "done" || existingUt.state === "done")) {
          return NextResponse.json({
            ok: false,
            error: "Task reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0;
        const rewardPoints = Number(task.reward_points) || 5;

        sqliteDB.updateUserTask(targetUserId, task.id, "done", 0, 1);
        if (rewardUsdt > 0) {
          sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          sqliteDB.addPoints(targetUserId, rewardPoints);
        }
        await sqliteDB.checkAndAwardReferralReward(targetUserId);
      }

      const updatedUser = sqliteDB.getUserById(targetUserId);
      return NextResponse.json({
        ok: true,
        ...getStandardPayload(targetUserId, updatedUser),
      });
    }

    if (action === "verify_telegram_join") {
      const { taskId } = data || {};
      if (!taskId) {
        return NextResponse.json({ ok: false, error: "Task ID is required" }, { status: 400 });
      }

      const task = sqliteDB.getTaskById(Number(taskId));
      if (!task) {
        return NextResponse.json({ ok: false, error: "Task not found" }, { status: 404 });
      }

      // Check if already completed AND already rewarded!
      const userTasks = sqliteDB.getUserTasks(targetUserId);
      const existingUt = userTasks.find((ut: any) => ut.id === task.id);
      const existingTx = sqliteDB.getUserTransactions(targetUserId).find(
        (t: any) => t.type === "task_reward" && t.description === task.title
      );
      if (existingUt && (existingUt.user_state === "done" || existingUt.state === "done") && existingTx) {
        return NextResponse.json({ ok: false, error: "This channel task has already been completed and rewarded!" }, { status: 400 });
      }

      const channel = task.url || data?.channel || "";
      if (!channel) {
        return NextResponse.json({ ok: false, error: "Target channel is not configured for this task" }, { status: 400 });
      }

      const user = sqliteDB.getUserById(targetUserId);
      const userTgId = user?.telegram_id || telegramId;
      if (!userTgId) {
        return NextResponse.json({ ok: false, error: "Could not identify your Telegram account" }, { status: 400 });
      }

      const check = await verifyUserJoinedChannel(channel, userTgId);
      if (!check.isMember) {
        return NextResponse.json({
          ok: false,
          error: "You haven't joined this channel yet! Please join the channel first, then tap Verify.",
        });
      }

      // Member confirmed! Check if already rewarded previously
      const rewardUsdt = Number(task.reward_usdt) || 0.20;
      const rewardPoints = Number(task.reward_points) || 5;

      sqliteDB.updateUserTask(targetUserId, Number(taskId), "done", 0, 1);
      if (!existingTx) {
        if (rewardUsdt > 0) {
          sqliteDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          sqliteDB.addPoints(targetUserId, rewardPoints);
        }
      }

      // Check if user completed all channel tasks and award referrer
      await sqliteDB.checkAndAwardReferralReward(targetUserId);

      return NextResponse.json({
        ok: true,
        ...getStandardPayload(targetUserId),
        message: existingTx ? "Channel membership re-verified successfully!" : "Channel membership verified successfully!",
      });
    }

    if (action === "join_country") {
      const { code, name } = data || {};
      const country = sqliteDB.joinCountry(targetUserId, code || "in", name || "India");

      // NOTICE: We do NOT automatically award task 104 reward here.
      // The user joins the guild and sees the welcome message.
      // They can now navigate to the Tasks tab and claim their +0.50 USDT Guild Reward there!

      return NextResponse.json({
        ok: true,
        country,
        ...getStandardPayload(targetUserId),
        message: `Welcome to ${name || country?.name || "the guild"}!`,
      });
    }

    if (action === "get_country_members") {
      const { countryCode } = data || {};
      const members = countryCode ? sqliteDB.getGuildMembers(countryCode, targetUserId) : [];
      return NextResponse.json({ ok: true, members, countryCode });
    }

    if (action === "connect_wallet") {
      const { network, address } = data || {};
      if (network !== "ton" && network !== "evm") {
        return NextResponse.json({ ok: false, error: "Invalid wallet network" }, { status: 400 });
      }
      sqliteDB.updateUserWallet(targetUserId, network, address || null);
      return NextResponse.json({
        ok: true,
        ...getStandardPayload(targetUserId),
      });
    }

    if (action === "create_nft_order") {
      const { nftId, currency, network, walletAddress } = data || {};
      if (!nftId) {
        return NextResponse.json({ ok: false, error: "NFT ID is required" }, { status: 400 });
      }
      const sysSettings = sqliteDB.getSystemSettings();
      const chosenNetwork = network === "bsc" ? "bsc" : "ton";
      const chosenCurrency = currency === "USDT" ? "USDT" : "TON";
      const receiverWallet = chosenNetwork === "ton" ? sysSettings.admin_ton_wallet : sysSettings.admin_evm_wallet;
      if (!receiverWallet) {
        return NextResponse.json({
          ok: false,
          error: `Admin ${chosenNetwork.toUpperCase()} receiving wallet is not configured yet. Please contact admin.`,
        }, { status: 400 });
      }
      const { order, nft } = sqliteDB.createNftOrder(
        targetUserId,
        Number(nftId),
        chosenCurrency,
        chosenNetwork,
        walletAddress || ""
      );
      return NextResponse.json({
        ok: true,
        order,
        nft,
        receiverWallet,
      });
    }

    if (action === "confirm_nft_order") {
      const { orderId, txHash, walletAddress, network } = data || {};
      if (!orderId || !txHash) {
        return NextResponse.json({ ok: false, error: "Order ID and transaction proof are required" }, { status: 400 });
      }
      const res = sqliteDB.completeNftOrder(
        targetUserId,
        String(orderId),
        String(txHash),
        String(walletAddress || ""),
        network === "bsc" ? "bsc" : "ton"
      );
      return NextResponse.json({
        ok: true,
        ...res,
        ...getStandardPayload(targetUserId),
      });
    }

    if (action === "withdraw") {
      const { wallet, feeTxHash, feeNetwork } = data || {};
      const result = sqliteDB.requestWithdrawal(
        targetUserId,
        wallet || "0x0000000000000000000000000000000000000000",
        undefined,
        feeTxHash || null,
        feeNetwork || null
      );
      return NextResponse.json({
        ok: true,
        result,
        ...getStandardPayload(targetUserId),
      });
    }

    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("Action API error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
