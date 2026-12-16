import { NextResponse } from "next/server";
import { supabaseDB, verifyTelegramAuth, isAdminTelegramId } from "@/lib/supabaseDb";
import { verifyMandatoryChannelsForUser } from "@/lib/mandatoryChannels";

export const dynamic = "force-dynamic";

const BOT_TOKEN = process.env.BOT_TOKEN || "";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { initData, sessionToken: clientSessionToken, telegramId, username, firstName, lastName, ref } = body;

    let targetTelegramId: string | null = null;
    let targetUsername = username;
    let targetFirstName = firstName;
    let targetLastName = lastName;
    let targetRef = ref;
    let isVerifiedTelegram = false;

    if (initData) {
      const authResult = verifyTelegramAuth(initData, BOT_TOKEN);
      if (authResult.isValid && authResult.user) {
        isVerifiedTelegram = true;
        targetTelegramId = String(authResult.user.id);
        targetUsername = authResult.user.username || targetUsername;
        targetFirstName = authResult.user.first_name || targetFirstName;
        targetLastName = authResult.user.last_name || targetLastName;
      }
      try {
        const params = new URLSearchParams(initData);
        const startParam = params.get("start_param");
        if (startParam && !targetRef) {
          targetRef = startParam;
        }
      } catch {}
    }

    if (!isVerifiedTelegram && clientSessionToken) {
      const sessionUser = await supabaseDB.getUserBySession(clientSessionToken);
      if (sessionUser) {
        targetTelegramId = sessionUser.telegram_id;
        targetUsername = sessionUser.username || targetUsername;
        targetFirstName = sessionUser.first_name || targetFirstName;
        targetLastName = sessionUser.last_name || targetLastName;
        isVerifiedTelegram = true;
      }
    }

    if (!targetTelegramId) {
      return NextResponse.json(
        {
          ok: false,
          requireTelegram: true,
          error: "Authentication required: Please open this Mini App inside Telegram via @ChristmasWalletBot.",
        },
        { status: 403 }
      );
    }

    const { user: registeredUser, sessionToken } = await supabaseDB.authenticateOrRegister(targetTelegramId, {
      username: targetUsername,
      first_name: targetFirstName,
      last_name: targetLastName,
      ref: targetRef,
    });

    const mandatoryCheck = await verifyMandatoryChannelsForUser(registeredUser.id, targetTelegramId);

    const dbUser = (await supabaseDB.getUserById(registeredUser.id)) || registeredUser;
    if (Number((dbUser as any).is_banned) === 1) {
      return NextResponse.json(
        { ok: false, banned: true, error: "Your account has been permanently banned for violating fair-play rules." },
        { status: 403 }
      );
    }

    const [
      referralStats,
      tasks,
      transactions,
      withdrawals,
      countries,
      guildMembers,
      globalLeaderboard,
      countryLeaderboard,
      streakConfig,
      settings,
      nfts,
      userNfts,
      nftOwners,
      isAdmin,
    ] = await Promise.all([
      supabaseDB.getReferralStats(dbUser.id),
      supabaseDB.getUserTasks(dbUser.id),
      supabaseDB.getUserTransactions(dbUser.id),
      supabaseDB.getUserWithdrawals(dbUser.id),
      supabaseDB.getCountries(),
      dbUser.country_code ? supabaseDB.getGuildMembers(dbUser.country_code, dbUser.id) : Promise.resolve([]),
      supabaseDB.getGlobalLeaderboard(dbUser.id),
      supabaseDB.getCountryLeaderboard(dbUser.country_code || "in", dbUser.id),
      supabaseDB.getStreakConfig(),
      supabaseDB.getSystemSettings(),
      supabaseDB.getNfts(false),
      supabaseDB.getUserNfts(dbUser.id),
      supabaseDB.getAllNftOwners(dbUser.id),
      isAdminTelegramId(dbUser.telegram_id),
    ]);

    const countryObj = countries.find((c) => c.code === dbUser.country_code);
    const todayStr = new Date().toISOString().split("T")[0];
    const checkedToday = dbUser.last_checkin_date === todayStr;

    const formattedUser = {
      id: dbUser.id,
      telegram_id: dbUser.telegram_id,
      username: dbUser.username || `user_${dbUser.telegram_id}`,
      first_name: dbUser.first_name || "User",
      last_name: dbUser.last_name || "",
      balance_usdt: dbUser.balance_usdt,
      campaign_points: Number(dbUser.campaign_points) || 0,
      country: dbUser.country_code
        ? {
            code: dbUser.country_code,
            name: dbUser.country_name || countryObj?.name || "",
            rank: countryObj?.rank || 1,
            members: countryObj?.members || 1,
            points: countryObj?.points || dbUser.country_points || 0,
          }
        : null,
      streak: dbUser.streak,
      completed_days: dbUser.completed_days,
      checked_today: checkedToday,
      referral_link: `https://t.me/ChristmasWalletBot?start=${dbUser.referral_code}`,
      referral_count: referralStats.referral_count,
      referral_earned: referralStats.referral_earned,
      is_admin: isAdmin,
      ton_wallet: dbUser.ton_wallet || null,
      evm_wallet: dbUser.evm_wallet || null,
    };

    return NextResponse.json({
      ok: true,
      user: formattedUser,
      settings,
      streakConfig,
      checkin: {
        streak: dbUser.streak,
        completed_days: dbUser.completed_days,
        checked_today: checkedToday,
        reward_usdt: streakConfig.daily_reward_usdt,
        day7_reward_usdt: streakConfig.day7_reward_usdt,
        reward_points: streakConfig.reward_points,
      },
      sessionToken,
      referralStats,
      tasks,
      transactions,
      withdrawals,
      countries,
      guildMembers,
      globalLeaderboard,
      countryLeaderboard,
      nfts,
      userNfts,
      nftOwners,
      requireMandatoryAccess: !mandatoryCheck.passed,
      missingMandatoryChannels: mandatoryCheck.missingChannels,
      newlyRewardedMandatory: mandatoryCheck.newlyRewarded,
    });
  } catch (err: any) {
    console.error("Auth API error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionToken = searchParams.get("token");

    if (!sessionToken) {
      return NextResponse.json({ ok: false, error: "Token required" }, { status: 401 });
    }

    const dbUser = await supabaseDB.getUserBySession(sessionToken);
    if (!dbUser) {
      return NextResponse.json({ ok: false, error: "Invalid or expired session" }, { status: 401 });
    }

    const [
      referralStats,
      tasks,
      transactions,
      withdrawals,
      countries,
      guildMembers,
      globalLeaderboard,
      countryLeaderboard,
      settings,
      streakConfig,
      isAdmin,
    ] = await Promise.all([
      supabaseDB.getReferralStats(dbUser.id),
      supabaseDB.getUserTasks(dbUser.id),
      supabaseDB.getUserTransactions(dbUser.id),
      supabaseDB.getUserWithdrawals(dbUser.id),
      supabaseDB.getCountries(),
      dbUser.country_code ? supabaseDB.getGuildMembers(dbUser.country_code, dbUser.id) : Promise.resolve([]),
      supabaseDB.getGlobalLeaderboard(dbUser.id),
      supabaseDB.getCountryLeaderboard(dbUser.country_code || "in", dbUser.id),
      supabaseDB.getSystemSettings(),
      supabaseDB.getStreakConfig(),
      isAdminTelegramId(dbUser.telegram_id),
    ]);

    const countryObj = countries.find((c) => c.code === dbUser.country_code);
    const todayStr = new Date().toISOString().split("T")[0];
    const checkedToday = dbUser.last_checkin_date === todayStr;

    return NextResponse.json({
      ok: true,
      user: {
        id: dbUser.id,
        telegram_id: dbUser.telegram_id,
        username: dbUser.username || `user_${dbUser.telegram_id}`,
        first_name: dbUser.first_name || "User",
        last_name: dbUser.last_name || "",
        balance_usdt: dbUser.balance_usdt,
      campaign_points: Number(dbUser.campaign_points) || 0,
        country: dbUser.country_code
          ? {
              code: dbUser.country_code,
              name: dbUser.country_name || countryObj?.name || "",
              rank: countryObj?.rank || 1,
              members: countryObj?.members || 1,
              points: countryObj?.points || dbUser.country_points || 0,
            }
          : null,
        streak: dbUser.streak,
        completed_days: dbUser.completed_days,
        checked_today: checkedToday,
        referral_link: `https://t.me/ChristmasWalletBot?start=${dbUser.referral_code}`,
        referral_count: referralStats.referral_count,
        referral_earned: referralStats.referral_earned,
        is_admin: isAdmin,
        ton_wallet: dbUser.ton_wallet || null,
        evm_wallet: dbUser.evm_wallet || null,
      },
      settings,
      streakConfig,
      referralStats,
      tasks,
      transactions,
      withdrawals,
      countries,
      guildMembers,
      globalLeaderboard,
      countryLeaderboard,
    });
  } catch (err: any) {
    console.error("Auth GET error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
