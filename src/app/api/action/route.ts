import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseDB, isAdminTelegramId, verifyTelegramAuth } from "@/lib/supabaseDb";
import { verifyUserJoinedChannel } from "@/lib/telegram";
import { verifyMandatoryChannelsForUser } from "@/lib/mandatoryChannels";

const AD_TOKEN_SECRET = process.env.BOT_TOKEN || process.env.ADMIN_SECRET_KEY || "cw_ad_secret_fallback";

function createAdToken(userId: number, taskId: number): string {
  const issuedAt = Date.now();
  const nonce = crypto.randomBytes(6).toString("hex");
  const payload = `${userId}:${taskId}:${issuedAt}:${nonce}`;
  const sig = crypto.createHmac("sha256", AD_TOKEN_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifyAdToken(token: string, expectedUserId: number, expectedTaskId: number): { ok: boolean; nonce?: string; error?: string } {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { ok: false, error: "Missing ad verification token. Please watch the ad in-app." };
  }
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return { ok: false, error: "Invalid ad verification token." };

  const expectedSig = crypto.createHmac("sha256", AD_TOKEN_SECRET).update(payload).digest("hex");
  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return { ok: false, error: "Invalid ad token signature." };
  }

  const [uStr, tStr, tsStr, nonce] = payload.split(":");
  if (Number(uStr) !== Number(expectedUserId) || Number(tStr) !== Number(expectedTaskId)) {
    return { ok: false, error: "Ad token does not match this user or task." };
  }

  const elapsedSec = (Date.now() - Number(tsStr)) / 1000;
  if (elapsedSec < 4) {
    return { ok: false, error: "Ad was closed too quickly. Please wait at least 5 seconds." };
  }
  if (elapsedSec > 300) {
    return { ok: false, error: "Ad session expired. Please try again." };
  }
  return { ok: true, nonce };
}

export const dynamic = "force-dynamic";

async function formatUserForClient(dbUser: any, countries?: any[]) {
  if (!dbUser) return null;
  const list = countries || (await supabaseDB.getCountries());
  const countryObj = list.find((c: any) => c.code === dbUser.country_code);
  const refStats = await supabaseDB.getReferralStats(dbUser.id);
  const isAdmin = await isAdminTelegramId(dbUser.telegram_id);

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
    is_admin: isAdmin,
    ton_wallet: dbUser.ton_wallet || null,
    evm_wallet: dbUser.evm_wallet || null,
  };
}

async function getStandardPayload(targetUserId: number, updatedUser?: any) {
  const user = updatedUser || (await supabaseDB.getUserById(targetUserId));
  const [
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
    settings,
  ] = await Promise.all([
    supabaseDB.getCountries(),
    user?.country_code ? supabaseDB.getGuildMembers(user.country_code, targetUserId) : Promise.resolve([]),
    supabaseDB.getUserTasks(targetUserId),
    supabaseDB.getUserTransactions(targetUserId),
    supabaseDB.getUserWithdrawals(targetUserId),
    supabaseDB.getReferralStats(targetUserId),
    supabaseDB.getGlobalLeaderboard(targetUserId),
    supabaseDB.getCountryLeaderboard(user?.country_code || "in", targetUserId),
    supabaseDB.getNfts(false),
    supabaseDB.getUserNfts(targetUserId),
    supabaseDB.getAllNftOwners(targetUserId),
    supabaseDB.getSystemSettings(),
  ]);

  return {
    user: await formatUserForClient(user, countries),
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
    settings,
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, telegramId, sessionToken, data } = body;

    const BOT_TOKEN = process.env.BOT_TOKEN || "";

    let targetUserId = 0;
    if (sessionToken) {
      const user = await supabaseDB.getUserBySession(sessionToken);
      if (!user) {
        return NextResponse.json({ ok: false, requireTelegram: true, error: "Invalid or expired session. Please launch from Telegram." }, { status: 401 });
      }
      targetUserId = user.id;
    } else if (body.initData && BOT_TOKEN) {
      const authResult = verifyTelegramAuth(body.initData, BOT_TOKEN);
      if (authResult.isValid && authResult.user) {
        const tgId = String(authResult.user.id);
        const user = await supabaseDB.getUserByTelegramId(tgId);
        if (user) {
          targetUserId = user.id;
        } else {
          const reg = await supabaseDB.authenticateOrRegister(tgId, {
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

    const authUser = await supabaseDB.getUserById(targetUserId);
    if (!authUser) {
      return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
    }
    if (Number((authUser as any).is_banned) === 1) {
      return NextResponse.json({
        ok: false,
        banned: true,
        error: "Your account has been permanently banned for violating fair-play rules.",
      }, { status: 403 });
    }

    if (action === "start_ad_task") {
      const { taskId } = data || {};
      if (!taskId) {
        return NextResponse.json({ ok: false, error: "Task ID is required" }, { status: 400 });
      }
      const task = await supabaseDB.getTaskById(Number(taskId));
      if (!task || (task.mode !== "ad" && task.mode !== "popup")) {
        return NextResponse.json({ ok: false, error: "Invalid ad task" }, { status: 400 });
      }
      const dailyLimit = Number(task.max_ads) > 0 ? Number(task.max_ads) : 10;
      const { countToday, secondsSinceLast } = await supabaseDB.getAdCompletionsToday(targetUserId, task.title);
      if (countToday >= dailyLimit) {
        return NextResponse.json({
          ok: false,
          error: `Daily limit of ${dailyLimit} reached for this task! Come back tomorrow.`,
        }, { status: 400 });
      }
      if (secondsSinceLast !== null && secondsSinceLast < 5) {
        return NextResponse.json({
          ok: false,
          error: `Please wait ${Math.ceil(5 - secondsSinceLast)}s before starting the next ad.`,
        }, { status: 429 });
      }
      const adToken = createAdToken(targetUserId, task.id);
      return NextResponse.json({ ok: true, adToken });
    }

    if (action === "reset") {
      const user = await supabaseDB.getUserById(targetUserId);
      if (!user || !(await isAdminTelegramId(user.telegram_id))) {
        return NextResponse.json({ ok: false, error: "Unauthorized: Admin only" }, { status: 403 });
      }
      await supabaseDB.resetAllToZero();
      return NextResponse.json({ ok: true, message: "All user activities and rankings reset to zero." });
    }

    if (action === "sync_balance") {
      return NextResponse.json({
        ok: true,
        ...(await getStandardPayload(targetUserId)),
      });
    }

    if (action === "verify_mandatory_access") {
      const user = await supabaseDB.getUserById(targetUserId);
      if (!user) {
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }
      const tgId = user.telegram_id || (telegramId ? String(telegramId) : null);
      const check = await verifyMandatoryChannelsForUser(targetUserId, tgId);
      if (!check.passed) {
        return NextResponse.json({
          ok: false,
          requireMandatoryAccess: true,
          missingMandatoryChannels: check.missingChannels,
          newlyRewardedMandatory: check.newlyRewarded,
          error: check.missingChannels.length === 1
            ? `Please join "${check.missingChannels[0].title}" to unlock the Mini App.`
            : `Please join all ${check.missingChannels.length} required channels to unlock the Mini App.`,
        }, { status: 403 });
      }
      return NextResponse.json({
        ok: true,
        requireMandatoryAccess: false,
        missingMandatoryChannels: [],
        newlyRewardedMandatory: check.newlyRewarded,
        ...(await getStandardPayload(targetUserId)),
      });
    }

    if (action === "checkin") {
      const user = await supabaseDB.getUserById(targetUserId);
      if (!user) {
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }

      const tgId = user.telegram_id || (telegramId ? String(telegramId) : null);
      const mandatoryCheck = await verifyMandatoryChannelsForUser(targetUserId, tgId);
      if (!mandatoryCheck.passed) {
        const updatedTasks = await supabaseDB.getUserTasks(targetUserId);
        return NextResponse.json({
          ok: false,
          requireMandatoryChannels: true,
          missingChannels: mandatoryCheck.missingChannels,
          tasks: updatedTasks,
          error: mandatoryCheck.missingChannels.length === 1
            ? `To claim daily rewards, you must be a member of "${mandatoryCheck.missingChannels[0].title}".`
            : `To claim daily rewards, you must be a member of all ${mandatoryCheck.missingChannels.length} official channels.`,
        }, { status: 403 });
      }

      try {
        const result = await supabaseDB.claimDailyCheckin(targetUserId);
        return NextResponse.json({
          ok: true,
          result,
          ...(await getStandardPayload(targetUserId)),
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

      const task = await supabaseDB.getTaskById(Number(taskId));
      if (!task) {
        return NextResponse.json({ ok: false, error: "Task not found" }, { status: 404 });
      }

      if (task.is_active === 0) {
        return NextResponse.json({ ok: false, error: "This task is currently inactive." }, { status: 400 });
      }

      const currentUser = await supabaseDB.getUserById(targetUserId);
      if (!currentUser) {
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }

      const userTasks = await supabaseDB.getUserTasks(targetUserId);
      const existingUt = userTasks.find((ut: any) => ut.id === task.id);

      if (task.mode === "join") {
        return NextResponse.json({
          ok: false,
          error: "Mandatory channel tasks require official membership verification.",
        }, { status: 400 });
      }

      if (task.mode === "guild" || task.id === 104) {
        if (!currentUser.country_code) {
          return NextResponse.json({
            ok: false,
            error: "You must join a country guild before claiming this reward!",
            requireCountry: true,
          }, { status: 400 });
        }

        const claimed = await supabaseDB.claimOneTimeTask(targetUserId, task.id);
        if (!claimed) {
          return NextResponse.json({
            ok: false,
            error: "Country guild reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0.50;
        const rewardPoints = Number(task.reward_points) || 5;

        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title || "Join Country Guild");
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(targetUserId, rewardPoints);
        }
        await supabaseDB.checkAndAwardReferralReward(targetUserId);
      } else if (task.mode === "link" || task.mode === "social") {
        const isDaily = task.category === "daily";
        const claimed = isDaily
          ? await supabaseDB.claimDailyTask(targetUserId, task.id)
          : await supabaseDB.claimOneTimeTask(targetUserId, task.id);
        if (!claimed) {
          return NextResponse.json({
            ok: false,
            error: isDaily
              ? "Today's reward for this task has already been claimed! Come back tomorrow."
              : "This task reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0.25;
        const rewardPoints = Number(task.reward_points) || 5;

        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(targetUserId, rewardPoints);
        }
        await supabaseDB.checkAndAwardReferralReward(targetUserId);
      } else if ((task.mode === "ad" || task.mode === "popup") && task.category !== "special") {
        const tokenCheck = verifyAdToken(data?.adToken, targetUserId, task.id);
        if (!tokenCheck.ok || !tokenCheck.nonce) {
          return NextResponse.json({
            ok: false,
            error: tokenCheck.error || "Invalid ad verification.",
          }, { status: 403 });
        }

        const isFreshNonce = await supabaseDB.claimAdNonce(tokenCheck.nonce);
        if (!isFreshNonce) {
          return NextResponse.json({
            ok: false,
            error: "This ad reward has already been claimed.",
          }, { status: 403 });
        }

        const dailyLimit = Number(task.max_ads) > 0 ? Number(task.max_ads) : 10;
        const { countToday, secondsSinceLast } = await supabaseDB.getAdCompletionsToday(targetUserId, task.title);
        if (countToday >= dailyLimit) {
          return NextResponse.json({
            ok: false,
            error: `Daily limit of ${dailyLimit} reached for this task! Come back tomorrow.`,
          }, { status: 400 });
        }
        if (secondsSinceLast !== null && secondsSinceLast < 5) {
          return NextResponse.json({
            ok: false,
            error: "Please wait a few seconds between ad completions.",
          }, { status: 429 });
        }

        const rewardUsdt = Number(task.reward_usdt) || (task.mode === "popup" ? 0.20 : 0.10);
        const rewardPoints = Number(task.reward_points) || 5;
        const nextCount = countToday + 1;

        await supabaseDB.updateUserTask(targetUserId, task.id, nextCount >= dailyLimit ? "done" : "available", nextCount, 0);
        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(targetUserId, rewardPoints);
        }
      } else if (task.mode === "social_verify") {
        const socialUsername = String(data?.socialUsername || "").trim().replace(/^@+/, "");
        if (socialUsername.length < 2 || socialUsername.length > 64) {
          return NextResponse.json({
            ok: false,
            error: "Please enter a valid social username for verification.",
          }, { status: 400 });
        }

        const claimed = await supabaseDB.claimOneTimeTask(targetUserId, task.id);
        if (!claimed) {
          return NextResponse.json({
            ok: false,
            error: "Task reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0;
        const rewardPoints = Number(task.reward_points) || 5;

        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, `${task.title} (@${socialUsername})`);
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(targetUserId, rewardPoints);
        }
        await supabaseDB.checkAndAwardReferralReward(targetUserId);
      } else {
        const claimed = await supabaseDB.claimOneTimeTask(targetUserId, task.id);
        if (!claimed) {
          return NextResponse.json({
            ok: false,
            error: "Task reward has already been claimed!",
          }, { status: 400 });
        }

        const rewardUsdt = Number(task.reward_usdt) || 0;
        const rewardPoints = Number(task.reward_points) || 5;

        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(targetUserId, rewardPoints);
        }
        await supabaseDB.checkAndAwardReferralReward(targetUserId);
      }

      const updatedUser = await supabaseDB.getUserById(targetUserId);
      return NextResponse.json({
        ok: true,
        ...(await getStandardPayload(targetUserId, updatedUser)),
      });
    }

    if (action === "verify_telegram_join") {
      const { taskId } = data || {};
      if (!taskId) {
        return NextResponse.json({ ok: false, error: "Task ID is required" }, { status: 400 });
      }

      const task = await supabaseDB.getTaskById(Number(taskId));
      if (!task) {
        return NextResponse.json({ ok: false, error: "Task not found" }, { status: 404 });
      }

      const isDaily = task.category === "daily" && Number(task.is_mandatory) !== 1;
      const userTasks = await supabaseDB.getUserTasks(targetUserId);
      const existingUt = userTasks.find((ut: any) => ut.id === task.id);
      if (existingUt && (existingUt.user_state === "done" || existingUt.state === "done")) {
        return NextResponse.json({
          ok: false,
          error: isDaily
            ? "Today's reward for this channel has already been claimed! Come back tomorrow."
            : "This channel task has already been completed and rewarded!",
        }, { status: 400 });
      }

      const channel = task.url || data?.channel || "";
      if (!channel) {
        return NextResponse.json({ ok: false, error: "Target channel is not configured for this task" }, { status: 400 });
      }

      const user = await supabaseDB.getUserById(targetUserId);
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

      const claimed = isDaily
        ? await supabaseDB.claimDailyTask(targetUserId, Number(taskId))
        : await supabaseDB.claimOneTimeTask(targetUserId, Number(taskId));

      if (!claimed) {
        return NextResponse.json({
          ok: false,
          error: isDaily
            ? "Today's reward for this channel has already been claimed!"
            : "This channel task has already been claimed!",
        }, { status: 400 });
      }

      const rewardUsdt = Number(task.reward_usdt) || 0.20;
      const rewardPoints = Number(task.reward_points) || 5;

      if (rewardUsdt > 0) {
        await supabaseDB.addTransaction(targetUserId, "task_reward", rewardUsdt, task.title);
      }
      if (rewardPoints > 0) {
        await supabaseDB.addPoints(targetUserId, rewardPoints);
      }

      await supabaseDB.checkAndAwardReferralReward(targetUserId);

      return NextResponse.json({
        ok: true,
        ...(await getStandardPayload(targetUserId)),
        message: "Channel membership verified and reward credited!",
      });
    }

    if (action === "join_country") {
      const { code, name } = data || {};
      const country = await supabaseDB.joinCountry(targetUserId, code || "in", name || "India");
      return NextResponse.json({
        ok: true,
        country,
        ...(await getStandardPayload(targetUserId)),
        message: `Welcome to ${name || country?.name || "the guild"}!`,
      });
    }

    if (action === "get_country_members") {
      const { countryCode } = data || {};
      const members = countryCode ? await supabaseDB.getGuildMembers(countryCode, targetUserId) : [];
      return NextResponse.json({ ok: true, members, countryCode });
    }

    if (action === "get_guild_chat") {
      const { countryCode } = data || {};
      if (!countryCode) {
        return NextResponse.json({ ok: false, error: "Country code is required" }, { status: 400 });
      }
      try {
        const messages = await supabaseDB.getGuildMessages(String(countryCode), targetUserId);
        return NextResponse.json({ ok: true, messages });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 403 });
      }
    }

    if (action === "send_guild_chat") {
      const { countryCode, message } = data || {};
      if (!countryCode) {
        return NextResponse.json({ ok: false, error: "Country code is required" }, { status: 400 });
      }
      try {
        const msg = await supabaseDB.sendGuildMessage(String(countryCode), targetUserId, String(message || ""));
        return NextResponse.json({ ok: true, message: msg });
      } catch (err: any) {
        return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
      }
    }

    if (action === "connect_wallet") {
      const { network, address } = data || {};
      if (network !== "ton" && network !== "evm") {
        return NextResponse.json({ ok: false, error: "Invalid wallet network" }, { status: 400 });
      }
      await supabaseDB.updateUserWallet(targetUserId, network, address || null);
      return NextResponse.json({
        ok: true,
        ...(await getStandardPayload(targetUserId)),
      });
    }

    if (action === "create_nft_order") {
      const { nftId, currency, network, walletAddress } = data || {};
      if (!nftId) {
        return NextResponse.json({ ok: false, error: "NFT ID is required" }, { status: 400 });
      }
      const sysSettings = await supabaseDB.getSystemSettings();
      const chosenNetwork = network === "bsc" ? "bsc" : "ton";
      const chosenCurrency = currency === "USDT" ? "USDT" : "TON";
      const receiverWallet = chosenNetwork === "ton" ? sysSettings.admin_ton_wallet : sysSettings.admin_evm_wallet;
      if (!receiverWallet) {
        return NextResponse.json({
          ok: false,
          error: `Admin ${chosenNetwork.toUpperCase()} receiving wallet is not configured yet. Please contact admin.`,
        }, { status: 400 });
      }
      const { order, nft } = await supabaseDB.createNftOrder(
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
      const res = await supabaseDB.completeNftOrder(
        targetUserId,
        String(orderId),
        String(txHash),
        String(walletAddress || ""),
        network === "bsc" ? "bsc" : "ton"
      );
      return NextResponse.json({
        ok: true,
        ...res,
        ...(await getStandardPayload(targetUserId)),
      });
    }

    if (action === "withdraw") {
      const { wallet, feeTxHash, feeNetwork } = data || {};
      if (!wallet || !String(wallet).trim() || String(wallet).startsWith("0x000000000000")) {
        return NextResponse.json({ ok: false, error: "Please connect your TON or EVM wallet before withdrawing." }, { status: 400 });
      }
      const result = await supabaseDB.requestWithdrawal(
        targetUserId,
        String(wallet).trim(),
        undefined,
        feeTxHash || null,
        feeNetwork || null
      );
      return NextResponse.json({
        ok: true,
        result,
        ...(await getStandardPayload(targetUserId)),
      });
    }

    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("Action API error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
