"use client";

import React, { useEffect, useState } from "react";
import { SnowCap } from "@/components/decorations/SnowCap";

interface CampaignPanelProps {
  campaignPoints: number;
}

const CAMPAIGN_START_MS = Date.parse("2026-12-17T00:00:00Z");
const CAMPAIGN_END_MS = Date.parse("2026-12-21T00:00:00Z");
const CAMPAIGN_TARGET = 700;

function formatUtcReset(msLeft: number): string {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

export function CampaignPanel({ campaignPoints }: CampaignPanelProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const pts = Math.max(0, Number(campaignPoints) || 0);
  const pct = Math.min(100, Math.round((pts / CAMPAIGN_TARGET) * 100));
  const isUnlocked = pts >= CAMPAIGN_TARGET;

  const isBeforeStart = nowMs < CAMPAIGN_START_MS;
  const isEnded = nowMs >= CAMPAIGN_END_MS;
  const currentDay = isBeforeStart
    ? 0
    : isEnded
    ? 4
    : Math.min(4, Math.floor((nowMs - CAMPAIGN_START_MS) / 86400000) + 1);

  // Next 00:00 UTC reset
  const d = new Date(nowMs);
  const nextUtcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
  const resetMs = isBeforeStart ? CAMPAIGN_START_MS - nowMs : nextUtcMidnight - nowMs;

  return (
    <div className="p-4 mt-1.5 rounded-[20px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#71302A] shadow-[var(--glow)] relative overflow-hidden">
      <SnowCap variant="compact" />
      <div className="relative z-10 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider font-black text-[#FFC247]">
              ⚡ 4-Day Early Withdrawal Pass
            </div>
            <div className="text-[22px] font-extrabold text-[var(--text)] mt-0.5 leading-tight">
              {pts.toLocaleString()} <span className="text-sm font-bold text-[var(--muted)]">/ {CAMPAIGN_TARGET} pts</span>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                isUnlocked
                  ? "bg-[#063B2A] border-[#00D884] text-[#00D884]"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-300"
              }`}
            >
              {isUnlocked ? "✅ Early Pass Unlocked" : isBeforeStart ? "Starts 00:00 UTC" : `Day ${currentDay} / 4`}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="w-full h-2.5 rounded-full bg-[#120706] border border-[#51201B] overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                isUnlocked
                  ? "bg-gradient-to-r from-[#00D884] to-[#00FFAA]"
                  : "bg-gradient-to-r from-[#FFC247] to-[#00D884]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10.5px] font-bold text-[var(--muted)] mt-1.5">
            <span>{pct}% complete</span>
            <span className="text-[#FFC247]">
              {isBeforeStart
                ? `Starts in ${formatUtcReset(resetMs)}`
                : isEnded
                ? "Public unlock: 24 Dec"
                : `UTC Reset (00:00): ${formatUtcReset(resetMs)}`}
            </span>
          </div>
        </div>

        <div className="text-[11px] text-[var(--muted)] font-semibold leading-snug pt-0.5 border-t border-white/[0.06]">
          {isUnlocked
            ? "🎉 Target reached! You unlocked Early Withdrawal access ahead of 24 Dec."
            : `Earn ${CAMPAIGN_TARGET} campaign pts in 4 days for Early Withdrawal • Regular unlock: 24 Dec`}
        </div>
      </div>
    </div>
  );
}
