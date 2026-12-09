"use client";

import React, { useEffect, useRef, useState } from "react";
import { Settings } from "@/types";
import { fmtU } from "@/lib/utils";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "adsgram-task": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        "data-block-id"?: string;
        "data-debug"?: string;
      };
    }
  }
}

interface AdsgramTaskCardProps {
  settings: Settings;
  onRewardCompleted: () => void;
  showToast: (message: string, type?: "ok" | "err" | "") => void;
}

export function AdsgramTaskCard({ settings, onRewardCompleted, showToast }: AdsgramTaskCardProps) {
  const taskRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(true);

  const enabled = settings?.adsgram_task_enabled !== false;
  const blockId = (settings?.adsgram_task_block_id || "task-64636").trim();
  const rewardUsdt = Number(settings?.adsgram_task_reward_usdt ?? 0.20);
  const rewardPoints = Number(settings?.adsgram_task_reward_points ?? 10);

  useEffect(() => {
    setVisible(true);
  }, [enabled, blockId]);

  useEffect(() => {
    if (!enabled || !blockId) return;
    const el = taskRef.current;
    if (!el) return;

    const handleReward = () => {
      showToast("Crediting Adsgram task reward...", "ok");
      setTimeout(() => {
        onRewardCompleted();
        showToast(`+${fmtU(rewardUsdt)} USDT & +${rewardPoints} pts earned!`, "ok");
      }, 1200);
    };

    const handleNotFound = () => {
      setVisible(false);
    };

    const handleError = () => {
      setVisible(false);
    };

    el.addEventListener("reward", handleReward);
    el.addEventListener("onReward", handleReward);
    el.addEventListener("bannerNotFound", handleNotFound);
    el.addEventListener("onBannerNotFound", handleNotFound);
    el.addEventListener("error", handleError);
    el.addEventListener("onError", handleError);

    return () => {
      el.removeEventListener("reward", handleReward);
      el.removeEventListener("onReward", handleReward);
      el.removeEventListener("bannerNotFound", handleNotFound);
      el.removeEventListener("onBannerNotFound", handleNotFound);
      el.removeEventListener("error", handleError);
      el.removeEventListener("onError", handleError);
    };
  }, [enabled, blockId, rewardUsdt, rewardPoints, onRewardCompleted, showToast]);

  if (!enabled || !blockId || !visible) {
    return null;
  }

  return (
    <div className="mb-3 rounded-[18px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#00D884]/40 p-3 shadow-[0_2px_14px_rgba(0,216,132,0.12)] animate-fadeUp">
      <div className="flex items-center justify-between mb-2 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#00D884]">
            ⚡ Partner Task
          </span>
        </div>
        <div className="text-[11px] font-extrabold text-[#00D884]">
          +{fmtU(rewardUsdt)} USDT <span className="text-[var(--muted)] font-semibold">+{rewardPoints} pts</span>
        </div>
      </div>

      <adsgram-task
        ref={taskRef}
        data-block-id={blockId}
        data-debug="false"
        style={
          {
            display: "block",
            width: "100%",
            "--adsgram-task-font-size": "13px",
            "--adsgram-task-icon-size": "44px",
            "--adsgram-task-icon-title-gap": "12px",
            "--adsgram-task-button-width": "76px",
          } as React.CSSProperties
        }
      >
        <p slot="reward" className="text-[11px] font-bold text-[#00D884] m-0">
          +{fmtU(rewardUsdt)} USDT · +{rewardPoints} pts
        </p>
        <div
          slot="button"
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-[11px] text-center cursor-pointer"
        >
          Go
        </div>
        <div
          slot="claim"
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FFC247] to-[#f59e0b] text-black font-extrabold text-[11px] text-center cursor-pointer"
        >
          Claim
        </div>
        <div
          slot="done"
          className="px-2.5 py-1 rounded-lg bg-[#063B2A] text-[#00D884] font-bold text-[10.5px] text-center"
        >
          Done
        </div>
      </adsgram-task>
    </div>
  );
}
