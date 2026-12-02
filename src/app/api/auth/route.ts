import { NextResponse } from "next/server";
import { sqliteDB, verifyTelegramAuth, isAdminTelegramId, ensureHydrated } from "@/lib/sqlite";
import { syncUserToSupabase } from "@/lib/supabaseSync";

export const dynamic = "force-dynamic";

const BOT_TOKEN = process.env.BOT_TOKEN || "";

export async function POST(req: Request) {
  try {
    await ensureHydrated();
    const body = await req.json();
    const { initData, sessionToken: clientSessionToken, telegramId, username, firstName, lastName, ref } = body;

    let targetTelegramId: string | null = null;
    let targetUsername = username;
    let targetFirstName = firstName;
    let targetLastName = lastName;
    let targetRef = ref;
    let isVerifiedTelegram = false;

    // 1. Cryptographic validation of Telegram WebApp initData if provided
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

    // 2. Validate existing authorized session token if not verified via initData
    if (!isVerifiedTelegram && clientSessionToken) {
      const sessionUser = sqliteDB.getUserBySession(clientSessionToken);
      if (sessionUser) {
        targetTelegramId = sessionUser.telegram_id;
        targetUsername = sessionUser.username || targetUsername;
        targetFirstName = sessionUser.first_name || targetFirstName;
        targetLastName = sessionUser.last_name || targetLastName;
        isVerifiedTelegram = true;
      }
    }


    // STRICT SECURITY: If no cryptographically authenticated Telegram account or valid session, BLOCK IMMEDIATELY!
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

    // Authenticate or register in SQLite database (with cloud restore & ledger verification)
    const { user: registeredUser, sessionToken } = await sqliteDB.authenticateOrRegister(targetTelegramId, {
      username: targetUsername,
      first_name: targetFirstName,
      last_name: targetLastName,
      ref: targetRef,
    });

    // Catch any pending referral reward if user had completed all channel tasks
    await sqliteDB.checkAndAwardReferralReward(registeredUser.id);

    // Always fetch latest state from database for 100% fresh balance & activity
    const dbUser = sqliteDB.getUserById(registeredUser.id) || registeredUser;
    if (dbUser) {
      syncUserToSupabase(dbUser).catch(() => {});
    }

    const referralStats = sqliteDB.getReferralStats(dbUser.id);
    const tasks = sqliteDB.getUserTasks(dbUser.id);
    const transactions = sqliteDB.getUserTransactions(dbUser.id);
    const withdrawals = sqliteDB.getUserWithdrawals(dbUser.id);
    const countries = sqliteDB.getCountries();
    const guildMembers = dbUser.country_code ? sqliteDB.getGuildMembers(dbUser.country_code, dbUser.id) : [];
    const globalLeaderboard = sqliteDB.getGlobalLeaderboard(dbUser.id);
    const countryLeaderboard = sqliteDB.getCountryLeaderboard(dbUser.country_code || "in", dbUser.id);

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
      is_admin: isAdminTelegramId(dbUser.telegram_id),
      ton_wallet: dbUser.ton_wallet || null,
      evm_wallet: dbUser.evm_wallet || null,
    };

    const streakConfig = sqliteDB.getStreakConfig();
    const settings = sqliteDB.getSystemSettings();
    const nfts = sqliteDB.getNfts(false);
    const userNfts = sqliteDB.getUserNfts(dbUser.id);
    const nftOwners = sqliteDB.getAllNftOwners(dbUser.id);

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
    });
  } catch (err: any) {
    console.error("Auth API error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionToken = searchParams.get("token");

  if (!sessionToken) {
    return NextResponse.json({ ok: false, error: "Token required" }, { status: 401 });
  }

  const dbUser = sqliteDB.getUserBySession(sessionToken);
  if (!dbUser) {
    return NextResponse.json({ ok: false, error: "Invalid session" }, { status: 401 });
  }

  const referralStats = sqliteDB.getReferralStats(dbUser.id);
  const tasks = sqliteDB.getUserTasks(dbUser.id);
  const transactions = sqliteDB.getUserTransactions(dbUser.id);
  const withdrawals = sqliteDB.getUserWithdrawals(dbUser.id);
  const countries = sqliteDB.getCountries();
  const guildMembers = dbUser.country_code ? sqliteDB.getGuildMembers(dbUser.country_code, dbUser.id) : [];
  const globalLeaderboard = sqliteDB.getGlobalLeaderboard(dbUser.id);
  const countryLeaderboard = sqliteDB.getCountryLeaderboard(dbUser.country_code || "in", dbUser.id);

  const countryObj = countries.find((c) => c.code === dbUser.country_code);
  const todayStr = new Date().toISOString().split("T")[0];
  const checkedToday = dbUser.last_checkin_date === todayStr;

  return NextResponse.json({
    ok: true,
    user: {
      id: dbUser.id,
      telegram_id: dbUser.telegram_id,
      username: dbUser.username,
      first_name: dbUser.first_name,
      last_name: dbUser.last_name,
      balance_usdt: dbUser.balance_usdt,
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
      is_admin: isAdminTelegramId(dbUser.telegram_id),
    },
    settings: sqliteDB.getSystemSettings(),
    streakConfig: sqliteDB.getStreakConfig(),
    referralStats,
    tasks,
    transactions,
    withdrawals,
    countries,
    guildMembers,
    globalLeaderboard,
    countryLeaderboard,
  });
}
