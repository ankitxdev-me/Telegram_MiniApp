"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";

export interface MandatoryChannelItem {
  id: number;
  title: string;
  url: string;
  joinUrl: string;
  reward_usdt?: number;
  reward_points?: number;
  alreadyClaimed?: boolean;
}

interface MandatoryChannelsModalProps {
  isOpen: boolean;
  mode?: "app_access" | "checkin";
  loading?: boolean;
  onClose: () => void;
  channels: MandatoryChannelItem[];
  onRetryClaim: () => void;
  onGoToTasks?: () => void;
}

export function MandatoryChannelsModal({
  isOpen,
  mode = "checkin",
  loading = false,
  onClose,
  channels,
  onRetryClaim,
  onGoToTasks,
}: MandatoryChannelsModalProps) {
  const isAppAccess = mode === "app_access";
  const hasAlreadyClaimed = channels.some((c) => c.alreadyClaimed);
  const hasUnclaimedReward = channels.some((c) => !c.alreadyClaimed && (c.reward_usdt || 0) > 0);

  const openChannel = (joinUrl: string) => {
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    if (tg?.openTelegramLink && joinUrl.startsWith("https://t.me/")) {
      tg.openTelegramLink(joinUrl);
    } else if (typeof window !== "undefined") {
      window.open(joinUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={isAppAccess ? () => {} : onClose}>
      <div className="flex flex-col items-center text-center pt-1 pb-2">
        <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center mb-3 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
          <span className="text-2xl">{isAppAccess ? "🔐" : "📢"}</span>
        </div>

        <h3 className="font-display text-[17px] font-black text-white leading-tight mb-1">
          {isAppAccess ? "Join Required Channels" : "Mandatory Channel(s) Required"}
        </h3>
        <p className="text-[12px] text-[#9cb0c9] leading-relaxed max-w-[300px] mb-4">
          {isAppAccess ? (
            hasAlreadyClaimed && !hasUnclaimedReward ? (
              <>
                You already claimed these rewards previously.{" "}
                <strong className="text-white">Re-join the channel(s) below</strong> to restore access to the Mini App.
              </>
            ) : (
              <>
                Join all required channels below to <strong className="text-white">unlock the Mini App</strong>
                {hasUnclaimedReward ? " and earn instant USDT rewards!" : "."}
              </>
            )
          ) : (
            <>
              To claim daily check-in rewards, you must be a member of all{" "}
              <strong className="text-white">{channels.length}</strong> official channel
              {channels.length > 1 ? "s" : ""} below.
            </>
          )}
        </p>

        {/* Missing Channels List */}
        <div className="w-full space-y-2 mb-4 max-h-[240px] overflow-y-auto pr-0.5">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
            >
              <div className="flex items-center gap-2.5 min-w-0 text-left">
                <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0">
                  <span className="text-[14px]">✈️</span>
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-white truncate">
                    {ch.title}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                    <span className="text-[11px] text-sky-400 font-semibold truncate">
                      {ch.url}
                    </span>
                    {ch.alreadyClaimed ? (
                      <span className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/25">
                        Re-join to restore
                      </span>
                    ) : (ch.reward_usdt || 0) > 0 ? (
                      <span className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                        +{Number(ch.reward_usdt).toFixed(2)} USDT
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openChannel(ch.joinUrl)}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 font-extrabold text-[11px] uppercase tracking-wider active:scale-95 transition-all"
              >
                Join ↗
              </button>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              if (!isAppAccess) onClose();
              onRetryClaim();
            }}
            className="w-full py-3 rounded-xl font-display font-black text-[13px] text-[#052e16] bg-gradient-to-r from-[#22c55e] to-[#4ade80] shadow-[0_4px_15px_rgba(34,197,94,0.35)] active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {loading
              ? "Verifying..."
              : isAppAccess
                ? "✅ Verify & Enter App"
                : "✅ I Have Joined — Verify & Claim"}
          </button>

          {!isAppAccess && onGoToTasks && (
            <button
              type="button"
              onClick={onGoToTasks}
              className="w-full py-2.5 rounded-xl font-bold text-[12px] text-[#9cb0c9] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] active:scale-[0.98] transition-all"
            >
              View All Tasks
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
