import React from "react";
import Image from "next/image";
import { DailyCheckin } from "@/types";
import { SnowCap } from "@/components/decorations/SnowCap";
import { fmtU } from "@/lib/utils";

interface StreakTrackerProps {
  checkin: DailyCheckin;
}

export function StreakTracker({ checkin }: StreakTrackerProps) {
  const days = Array.from({ length: 7 }, (_, i) => i + 1);
  const day7Reward = checkin.day7_reward_usdt !== undefined ? checkin.day7_reward_usdt : 2.0;

  return (
    <div className="p-4 mt-1.5 rounded-[20px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#71302A] shadow-[var(--glow)] relative overflow-hidden">
      <SnowCap variant="compact" />
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-3">
          <Image
            src="/assets/daily_streak.webp"
            alt="Daily Streak"
            width={54}
            height={54}
            className="w-[54px] h-[54px] object-contain filter drop-shadow-[0_2px_10px_rgba(255,160,20,0.35)]"
          />
          <div>
            <div className="text-[13px] text-[var(--muted)] font-bold">Daily Streak</div>
            <div className="text-[23px] font-extrabold text-[var(--text)] mt-0.5">
              {checkin.streak} {checkin.streak === 1 ? "Day" : "Days"}
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/40">
            <span className="text-[12px]">🎁</span>
            <span className="text-[11px] font-extrabold text-amber-300">
              7-Day Extra: +{fmtU(day7Reward)} $
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 mt-4 relative">
        <div className="absolute left-[7%] right-[7%] top-[15px] h-[3px] bg-white/[0.08] rounded-[2px]" />

        {days.map((day) => {
          const isDone = day <= checkin.completed_days;
          const isNext = !isDone && day === checkin.completed_days + 1 && !checkin.checked_today;
          const isDay7 = day === 7;

          return (
            <div key={day} className="relative text-center">
              {isDay7 ? (
                <div
                  className={`w-[34px] h-[34px] mx-auto flex items-center justify-center relative ${
                    isDone ? "filter drop-shadow-[0_0_8px_rgba(246,199,68,0.9)]" : ""
                  }`}
                >
                  <Image
                    src="/assets/referral_gift.webp"
                    alt="Gift Box"
                    width={34}
                    height={34}
                    className="w-full h-full object-contain"
                  />
                  {isNext && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                  )}
                </div>
              ) : (
                <div
                  className={`w-[30px] h-[30px] rounded-full mx-auto flex items-center justify-center relative z-10 transition-all ${
                    isDone
                      ? "bg-[var(--g)] border-2 border-[var(--g)] shadow-[0_0_14px_rgba(25,230,140,0.5)]"
                      : isNext
                      ? "bg-[var(--card3)] border-2 border-[var(--g)] animate-[pulseG_2s_infinite]"
                      : "bg-[var(--card3)] border-2 border-white/10"
                  }`}
                >
                  {isDone && (
                    <svg className="w-[15px] h-[15px] stroke-[var(--gtxt)] fill-none stroke-[3.4]" viewBox="0 0 24 24">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
              )}
              <span className={`block text-[10px] font-bold mt-1.5 ${isDay7 ? "text-amber-400 font-extrabold" : "text-[var(--muted)]"}`}>
                {isDay7 ? `Day 7 (+${fmtU(day7Reward)}$)` : `Day ${day}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

