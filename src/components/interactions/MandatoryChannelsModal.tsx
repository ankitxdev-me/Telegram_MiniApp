"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Button } from "@/components/ui/Button";

export interface MandatoryChannelItem {
  id: number;
  title: string;
  url: string;
  joinUrl: string;
}

interface MandatoryChannelsModalProps {
  isOpen: boolean;
  onClose: () => void;
  channels: MandatoryChannelItem[];
  onRetryClaim: () => void;
  onGoToTasks: () => void;
  isRetrying?: boolean;
}

export function MandatoryChannelsModal({
  isOpen,
  onClose,
  channels,
  onRetryClaim,
  onGoToTasks,
  isRetrying = false,
}: MandatoryChannelsModalProps) {
  const openChannel = (url: string) => {
    const clean = (url || "").trim();
    let link = clean;
    if (clean.startsWith("@")) {
      link = `https://t.me/${clean.replace("@", "")}`;
    } else if (!clean.startsWith("http")) {
      link = `https://t.me/${clean}`;
    }
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    if (tg?.openTelegramLink && link.includes("t.me/")) {
      tg.openTelegramLink(link);
    } else if (tg?.openLink && link.startsWith("http")) {
      tg.openLink(link);
    } else {
      window.open(link, "_blank");
    }
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <div className="text-[50px] mb-2 leading-none animate-bounce">📢</div>
        <div className="text-[19px] font-black text-[var(--text)] mb-1">
          Mandatory Channel{channels.length > 1 ? "s" : ""} Required
        </div>
        <div className="text-[12.5px] text-[var(--muted)] leading-relaxed font-semibold mb-4 px-2">
          {channels.length === 1
            ? "To claim daily check-in rewards, you must remain an active member of our official channel:"
            : `To claim daily check-in rewards, you must be a member of all official channels. You need to re-join (${channels.length}) channels:`}
        </div>

        {/* List of Missing Channels with Direct Action Buttons */}
        <div className="w-full space-y-2.5 mb-4 text-left">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-3 rounded-[15px] bg-[#1A0B0A] border border-[#51201B] flex items-center justify-between gap-3 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-extrabold text-white truncate">
                  {ch.title}
                </div>
                <div className="text-[11px] text-[#00D884] font-mono truncate">
                  {ch.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => openChannel(ch.joinUrl || ch.url)}
                className="px-3 py-2 rounded-[12px] bg-gradient-to-r from-[#00D884] to-[#009B5E] text-[#041A11] text-[12px] font-black flex items-center gap-1 active:scale-95 transition-all shadow-md flex-shrink-0"
              >
                <span>Join Channel</span>
                <span className="text-sm">↗</span>
              </button>
            </div>
          ))}
        </div>

        {/* Primary Action: Re-check & Claim Reward */}
        <Button
          onClick={onRetryClaim}
          disabled={isRetrying}
          className="w-full py-3 mb-2 flex items-center justify-center gap-2 font-black text-[13.5px]"
        >
          {isRetrying ? (
            <>
              <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
              <span>Verifying Channels...</span>
            </>
          ) : (
            <>
              <span>🔄</span>
              <span>I Have Joined — Verify & Claim</span>
            </>
          )}
        </Button>

        {/* Secondary Action: Go to Tasks Section */}
        <button
          type="button"
          onClick={onGoToTasks}
          className="w-full py-2.5 rounded-[12px] bg-[#21100F] border border-[#51201B] text-[12.5px] font-extrabold text-[#A6B8AE] hover:text-white transition-all active:scale-98"
        >
          View All Tasks
        </button>
      </div>
    </BottomSheet>
  );
}
