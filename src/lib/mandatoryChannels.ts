import { supabaseDB } from "@/lib/supabaseDb";
import { verifyUserJoinedChannel } from "@/lib/telegram";

export interface MissingMandatoryChannel {
  id: number;
  title: string;
  url: string;
  joinUrl: string;
  reward_usdt: number;
  reward_points: number;
  alreadyClaimed: boolean;
}

export interface NewlyRewardedChannel {
  id: number;
  title: string;
  reward_usdt: number;
  reward_points: number;
}

export interface MandatoryCheckResult {
  passed: boolean;
  missingChannels: MissingMandatoryChannel[];
  newlyRewarded: NewlyRewardedChannel[];
  totalNewUsdt: number;
  totalNewPoints: number;
}

function buildTelegramJoinUrl(rawUrl: string): string {
  const cleanUrl = (rawUrl || "").trim();
  if (cleanUrl.startsWith("@")) {
    return `https://t.me/${cleanUrl.replace("@", "")}`;
  }
  if (!cleanUrl.startsWith("http")) {
    return `https://t.me/${cleanUrl}`;
  }
  return cleanUrl;
}

/**
 * Verifies whether the user has joined all active mandatory (is_mandatory = 1) channels.
 * - Newly joined channels whose reward hasn't been claimed yet are credited once via claimOneTimeTask.
 * - Previously claimed channels (e.g. user left and rejoined) grant access without re-awarding.
 * - Triggers referral reward evaluation once all mandatory channels are joined.
 */
export async function verifyMandatoryChannelsForUser(
  userId: number,
  tgId: string | null | undefined
): Promise<MandatoryCheckResult> {
  if (!tgId || !/^\d+$/.test(String(tgId))) {
    return {
      passed: true,
      missingChannels: [],
      newlyRewarded: [],
      totalNewUsdt: 0,
      totalNewPoints: 0,
    };
  }

  const mandatoryChannels = await supabaseDB.getMandatoryJoinChannelsForUser(userId);
  if (mandatoryChannels.length === 0) {
    return {
      passed: true,
      missingChannels: [],
      newlyRewarded: [],
      totalNewUsdt: 0,
      totalNewPoints: 0,
    };
  }

  const missingChannels: MissingMandatoryChannel[] = [];
  const newlyRewarded: NewlyRewardedChannel[] = [];
  let totalNewUsdt = 0;
  let totalNewPoints = 0;

  for (const ch of mandatoryChannels) {
    if (!ch.url) continue;

    const check = await verifyUserJoinedChannel(ch.url, String(tgId));
    if (!check.isMember) {
      missingChannels.push({
        id: ch.id,
        title: ch.title,
        url: ch.url,
        joinUrl: buildTelegramJoinUrl(ch.url),
        reward_usdt: Number(ch.reward_usdt) || 0,
        reward_points: Number(ch.reward_points) || 0,
        alreadyClaimed: Boolean(ch.already_claimed),
      });
    } else {
      const newlyClaimed = await supabaseDB.claimOneTimeTask(userId, ch.id);
      if (newlyClaimed) {
        const rewardUsdt = Number(ch.reward_usdt) || 0;
        const rewardPoints = Number(ch.reward_points) || 0;
        if (rewardUsdt > 0) {
          await supabaseDB.addTransaction(userId, "task_reward", rewardUsdt, ch.title);
          totalNewUsdt = Math.round((totalNewUsdt + rewardUsdt) * 100) / 100;
        }
        if (rewardPoints > 0) {
          await supabaseDB.addPoints(userId, rewardPoints);
          totalNewPoints += rewardPoints;
        }
        newlyRewarded.push({
          id: ch.id,
          title: ch.title,
          reward_usdt: rewardUsdt,
          reward_points: rewardPoints,
        });
      }
    }
  }

  if (missingChannels.length === 0) {
    await supabaseDB.checkAndAwardReferralReward(userId);
  }

  return {
    passed: missingChannels.length === 0,
    missingChannels,
    newlyRewarded,
    totalNewUsdt,
    totalNewPoints,
  };
}
