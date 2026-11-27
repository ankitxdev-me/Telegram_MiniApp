"use client";

import React, { useState } from "react";
import Image from "next/image";
import { User, Settings, LeaderboardEntry } from "@/types";
import { Flag } from "@/components/ui/Flag";
import { Button } from "@/components/ui/Button";
import { fmtU } from "@/lib/utils";

interface ReferSectionProps {
  user: User;
  settings: Settings;
  globalLeaderboard: LeaderboardEntry[];
  countryLeaderboard: LeaderboardEntry[];
  referralStats: { referral_count: number; referral_earned: number; referral_pending: number };
  onCopyLink: () => void;
  onShareTelegram: () => void;
  onNativeShare: () => void;
}

const MEDALS = ["rank_gold_1", "rank_silver_2", "rank_bronze_3"];

export function ReferSection({
  user,
  settings,
  globalLeaderboard,
  countryLeaderboard,
  referralStats,
  onCopyLink,
  onShareTelegram,
  onNativeShare,
}: ReferSectionProps) {
  const [scope, setScope] = useState<"global" | "country">("global");

  const leaderboard = scope === "global" ? globalLeaderboard : countryLeaderboard;
  const myEntry = leaderboard.find((r) => r.is_me);

  return (
    <div className="px-4 py-2 pb-32">
      {/* 1. Large Hero Gift Image */}
      <div className="text-center pt-2 pb-1 relative animate-fadeUp">
        <Image
          src="/assets/referral_gift.webp"
          alt="Referral Gift"
          width={220}
          height={220}
          priority
          className="w-[58%] max-w-[210px] mx-auto block object-contain animate-floaty filter drop-shadow-[0_12px_28px_rgba(255,194,71,0.28)]"
        />
      </div>

      {/* 2. Classic Christmas Wallet Per-Refer Reward Badge */}
      <div className="flex justify-center -mt-1 mb-3.5 animate-fadeUp">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2A0E0C] border border-[#51201B] shadow-[0_2px_12px_rgba(0,0,0,0.4)]">
          <span className="text-[15px]">🎁</span>
          <span className="text-[13.5px] font-black text-white">Per Refer</span>
          <span className="text-[13.5px] font-black text-[#00D884]">
            {fmtU(settings.referral_reward_usdt || 0.5)} USDT
          </span>
        </div>
      </div>

      {/* 3. Referral Link Card */}
      <div className="card-base p-3.5 mb-3 rounded-[16px] animate-fadeUp border border-[#51201B]">
        <div className="text-[11px] text-[var(--muted)] font-black uppercase tracking-wider mb-2">
          Your Referral Link
        </div>
        <div className="flex items-center gap-2 p-2.5 px-3 rounded-[12px] bg-[#140807] border border-[#301714]">
          <span className="flex-1 min-w-0 text-[13px] text-[#00D884] font-black truncate font-mono">
            {user.referral_link}
          </span>
        </div>
      </div>

      {/* 4. Action Buttons Grid with 100% visible explicit green SVGs */}
      <div className="grid grid-cols-[1fr_52px_52px] gap-2.5 mb-3.5 animate-fadeUp">
        <Button
          onClick={onShareTelegram}
          className="h-full min-h-[50px] text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-md"
        >
          <span>Share to Telegram</span>
        </Button>

        <button
          onClick={onCopyLink}
          aria-label="Copy Referral Link"
          className="h-full min-h-[50px] rounded-[14px] bg-[#2B100F] border border-[#51201B] flex items-center justify-center active:scale-90 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-[#00D884]"
          title="Copy Link"
        >
          <svg className="w-5 h-5" fill="none" stroke="#00D884" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        </button>

        <button
          onClick={onNativeShare}
          aria-label="More share options"
          className="h-full min-h-[50px] rounded-[14px] bg-[#2B100F] border border-[#51201B] flex items-center justify-center active:scale-90 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-[#00D884]"
          title="More Share Options"
        >
          <svg className="w-5 h-5" fill="none" stroke="#00D884" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
        </button>
      </div>

      {/* 5. Referral Stats Containers (Aligned side-by-side with icons) */}
      <div className="grid grid-cols-2 gap-2.5 mb-3 animate-fadeUp">
        <div className="card-base p-3 rounded-[16px] border border-[#51201B] flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#00D884]/15 border border-[#00D884]/30 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="#00D884" strokeWidth="2.2" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-[var(--muted)] truncate">
              Total Referrals
            </div>
            <div className="text-[20px] font-black text-white mt-0.5 leading-tight">
              {referralStats.referral_count.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="card-base p-3 rounded-[16px] border border-[#51201B] flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#00D884]/15 border border-[#00D884]/30 flex items-center justify-center flex-shrink-0 p-1">
            <Image
              src="/assets/usdt_coin.png"
              alt="USDT"
              width={32}
              height={32}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-[var(--muted)] truncate">
              Total Earned
            </div>
            <div className="text-[18px] font-black text-white mt-0.5 leading-tight flex items-baseline gap-1">
              <span>{fmtU(referralStats.referral_earned)}</span>
              <span className="text-[10.5px] font-black text-[#00D884]">USDT</span>
            </div>
          </div>
        </div>
      </div>

      {/* Explanatory referral terms text right below stats cards */}
      <div className="text-[12px] text-[#A68F8D] leading-relaxed mb-4 px-1 animate-fadeUp">
        Earn {fmtU(settings.referral_reward_usdt || 0.5)} USDT for each qualified referral. A referral qualifies once your friend joins all required telegram channels.
        {referralStats.referral_pending > 0 && (
          <span className="block mt-1 text-amber-300 font-bold">
            ⏳ {referralStats.referral_pending} referral(s) pending mandatory channel verification.
          </span>
        )}
      </div>

      {/* 6. Leaderboard Section */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2 text-[17px] font-black text-white">
          <svg className="w-[20px] h-[20px] stroke-[var(--gold)] fill-none stroke-[2.2]" viewBox="0 0 24 24">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
          <span>Referral Leaderboard</span>
        </div>

        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as "global" | "country")}
          className="bg-[var(--card2)] border border-[var(--line)] rounded-[12px] text-[var(--text)] text-[12.5px] font-bold py-1.5 px-3 outline-none font-inherit cursor-pointer"
        >
          <option value="global">Global</option>
          <option value="country">My Country</option>
        </select>
      </div>

      <div className="card-base rounded-[18px] overflow-hidden border border-[#51201B]">
        {/* Table Header */}
        <div className="grid grid-cols-[34px_1fr_38px_64px_68px] items-center gap-1.5 p-[12px_14px_10px] border-b border-[var(--line2)] text-[11px] font-black text-[var(--muted2)] uppercase tracking-wider">
          <span className="text-center">#</span>
          <span>User</span>
          <span className="text-center">Country</span>
          <span className="text-right">Refers</span>
          <span className="text-right">Earned</span>
        </div>

        {/* Table Rows */}
        {leaderboard.length ? (
          leaderboard.map((r) => {
            const isTop3 = r.rank <= 3;
            const medalName = isTop3 ? MEDALS[r.rank - 1] : null;

            return (
              <div
                key={r.name + r.rank}
                className={`grid grid-cols-[34px_1fr_38px_64px_68px] items-center gap-1.5 p-[11px_14px] border-b border-[var(--line2)] last:border-b-0 text-[12.5px] font-bold ${
                  r.is_me ? "bg-[rgba(25,230,140,0.09)]" : ""
                }`}
              >
                <span className="text-center text-[var(--muted)] flex items-center justify-center">
                  {medalName ? (
                    <Image
                      src={`/assets/${medalName}.webp`}
                      alt={`Rank ${r.rank}`}
                      width={28}
                      height={28}
                      className="w-7 h-7 object-contain"
                    />
                  ) : (
                    r.rank
                  )}
                </span>

                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-[28px] h-[28px] rounded-full bg-gradient-to-br from-[var(--gd)] to-[var(--g)] text-[var(--gtxt)] flex items-center justify-center text-[12px] font-extrabold flex-shrink-0">
                    {r.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate text-[var(--text)]">
                    {r.name}
                    {r.is_me && " (You)"}
                  </span>
                </span>

                <span className="flex justify-center">
                  <Flag code={r.country_code} className="w-[22px] h-[22px]" />
                </span>

                <span className="text-right text-[var(--text)]">{r.referrals.toLocaleString()}</span>

                <span className="text-right text-[#00D884] font-extrabold">+{fmtU(r.earned_usdt)}</span>
              </div>
            );
          })
        ) : (
          <div className="text-center py-8 text-[var(--muted)] text-[13px] font-semibold">
            <b>No referrals yet</b>
            <div className="mt-1 text-xs">Be the first to invite friends & earn rewards!</div>
          </div>
        )}
      </div>

      {/* User's rank if not in visible leaderboard */}
      {myEntry && (
        <div className="card-base p-3 px-4 mt-3 rounded-[14px] flex justify-between items-center text-[13px] font-bold border border-[#51201B]">
          <span>Your Rank</span>
          <b className="text-[#00D884] text-[16px]">#{myEntry.rank}</b>
          <span>{myEntry.referrals} referrals</span>
        </div>
      )}

      {/* 7. Bottom Referral Terms & Notes (Discreet, at the very bottom) */}
      <div className="p-3.5 mt-5 rounded-[16px] bg-[#160706] border border-[#3A1412] text-[11.5px] text-[#8E7573] leading-relaxed animate-fadeUp">
        <div className="text-[11.5px] font-black text-[#D5A7A5] mb-1 flex items-center gap-1.5 uppercase tracking-wide">
          <span>📜</span>
          <span>Referral Program Terms</span>
        </div>
        <p>
          Invite friends using your unique link. When your invited friend joins all mandatory Telegram channels in Section 1, your <b>+{fmtU(settings.referral_reward_usdt || 0.5)} USDT</b> referral reward is credited directly to your balance!
        </p>
        {referralStats.referral_pending > 0 && (
          <div className="mt-1.5 text-amber-300 font-extrabold">
            ⏳ {referralStats.referral_pending} referral(s) pending mandatory channel verification.
          </div>
        )}
      </div>
    </div>
  );
}
