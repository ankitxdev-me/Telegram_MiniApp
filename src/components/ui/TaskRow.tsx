import React from "react";
import Image from "next/image";
import { Task } from "@/types";
import { fmtReset, fmtU } from "@/lib/utils";
import { Button } from "./Button";
import { Chip } from "./Chip";

interface TaskRowProps {
  task: Task;
  onAction: (task: Task, e: React.MouseEvent<HTMLButtonElement>) => void;
  mini?: boolean;
  hasCountry?: boolean;
  visitingCountdown?: number;
}

export function TaskRow({ task, onAction, mini = false, hasCountry = true, visitingCountdown }: TaskRowProps) {
  const icon = task.category === "daily" ? "task_daily" : "task_special";

  const openTelegramChannel = (url?: string) => {
    if (!url) return;
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    let targetUrl = url.trim();
    if (targetUrl.startsWith("@")) targetUrl = `https://t.me/${targetUrl.substring(1)}`;
    if (tg?.openTelegramLink && targetUrl.includes("t.me/")) {
      tg.openTelegramLink(targetUrl);
    } else if (tg?.openLink && targetUrl.startsWith("http")) {
      tg.openLink(targetUrl);
    } else if (typeof window !== "undefined") {
      window.open(targetUrl, "_blank");
    }
  };

  if (mini || task.state === "done") {
    const isJoin = task.mode === "join" && Boolean(task.url);
    return (
      <div 
        onClick={() => {
          if (isJoin) openTelegramChannel(task.url);
        }}
        className={`flex items-center gap-3 py-2.5 px-3.5 mb-2 rounded-[14px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#51201B] opacity-80 ${
          isJoin ? "cursor-pointer hover:border-[#00D884] transition-all" : ""
        }`}
      >
        <div className="w-8 h-8 rounded-[10px] bg-[var(--card3)] border border-[#71302A] flex items-center justify-center flex-shrink-0 overflow-hidden">
          <Image
            src={`/assets/${icon}.webp`}
            alt={task.title}
            width={32}
            height={32}
            className="w-full h-full object-contain p-0.5"
          />
        </div>
        <div className="flex-1 flex items-center justify-between min-w-0 pr-1">
          <div className="text-[13px] font-extrabold text-[var(--text)] truncate">{task.title}</div>
          <div className="text-[12px] text-[var(--g)] font-extrabold whitespace-nowrap ml-2">
            +{fmtU(task.reward_usdt)} USDT
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <Chip variant="ok" className="py-0.5 px-2 text-[10.5px]">
            Done
          </Chip>
          {isJoin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openTelegramChannel(task.url);
              }}
              className="text-[11px] text-[var(--g)] font-bold px-1.5 py-0.5 rounded bg-[rgba(0,216,132,0.12)] border border-[rgba(0,216,132,0.35)] hover:bg-[rgba(0,216,132,0.25)] active:scale-95 transition-all flex items-center gap-0.5"
              title="Open channel in Telegram"
            >
              <span>Channel</span>
              <span className="text-[10px]">↗</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  let subText = "";
  if (task.mode === "join") {
    subText = "Join & tap Verify to claim";
  } else if (task.mode === "guild" || task.id === 104) {
    subText = hasCountry ? "Joined! Tap Claim for reward" : "Join a country guild to claim";
  } else if (task.mode === "ad" || task.mode === "popup") {
    const limit = task.max_ads && task.max_ads > 0 ? task.max_ads : (task.id === 106 ? 2 : 3);
    const doneCount = Math.min(limit, task.ads_done || 0);
    if (visitingCountdown && visitingCountdown > 0) {
      subText = `Wait ${visitingCountdown}s for next ad`;
    } else if (task.state === "cooldown" && task.reset_in) {
      subText = `${limit}/${limit} • Unlocks in ${fmtReset(task.reset_in)}`;
    } else if (doneCount > 0 && task.reset_in) {
      subText = `${doneCount}/${limit} • Reset: ${fmtReset(task.reset_in)}`;
    } else {
      subText = `0/${limit} • 3h window`;
    }
  } else if (task.mode === "social_verify") {
    subText =
      task.state === "pending"
        ? "Tap Verify & enter your social username"
        : task.description || "Follow / complete & verify username";
  } else if (task.mode === "link") {
    subText =
      visitingCountdown && visitingCountdown > 0
        ? `Visiting... verifying in ${visitingCountdown}s`
        : task.description || "Tap Visit & wait 2–3 sec for reward";
  } else if (task.mode === "referral") {
    subText = `${task.progress || 0}/${task.need || 1} friends`;
  } else if (task.state === "pending") {
    subText = "Finish task, then verify";
  } else if (task.state === "review") {
    subText = "Waiting for admin review";
  } else if (task.description) {
    subText = task.description;
  }

  const perText = task.mode === "ad" ? " per ad" : task.mode === "popup" ? " per visit" : "";

  return (
    <div className="flex items-center gap-2.5 sm:gap-3.5 p-3 sm:p-3.5 mb-2.5 rounded-[18px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#51201B] hover:border-[#71302A] shadow-[0_2px_12px_rgba(0,0,0,0.28)] animate-fadeUp transition-all">
      {/* Responsive Task Icon Container */}
      <div className="w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-[14px] sm:rounded-[16px] bg-[var(--card3)] border border-[#71302A] flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm">
        <Image
          src={`/assets/${icon}.webp`}
          alt={task.title}
          width={52}
          height={52}
          className="w-full h-full object-contain p-1.5"
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[13px] sm:text-[14px] font-extrabold text-[var(--text)] leading-tight truncate">
          {task.title}
        </div>
        <div className="text-[11.5px] sm:text-[12.5px] text-[var(--g)] font-extrabold mt-0.5 flex items-center whitespace-nowrap gap-1">
          <span>+{fmtU(task.reward_usdt)} USDT</span>
          {perText && <i className="not-italic text-[var(--muted)] font-semibold text-[10.5px] sm:text-[11px]">{perText}</i>}
          {task.reward_points && hasCountry && (
            <i className="not-italic text-[var(--muted)] font-semibold text-[10.5px] sm:text-[11px]">
              +{task.reward_points} pts
            </i>
          )}
        </div>
        {subText && (
          <div className="text-[10.5px] sm:text-[11px] text-[var(--muted)] font-semibold mt-0.5 leading-tight truncate">
            {subText}
          </div>
        )}
      </div>

      <div className="flex-shrink-0">
        {task.state === "review" ? (
          <Chip variant="warn">In review</Chip>
        ) : task.state === "cooldown" && task.reset_in ? (
          <Chip variant="mute">{fmtReset(task.reset_in)}</Chip>
        ) : visitingCountdown && visitingCountdown > 0 ? (
          <Button
            variant="sm"
            disabled
            className="min-w-[68px] sm:min-w-[80px] bg-amber-500/20 border border-amber-500/50 text-amber-300 font-extrabold cursor-wait flex items-center justify-center gap-1 shadow-sm text-[11px] sm:text-xs"
          >
            <span className="w-2.5 h-2.5 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
            <span>{visitingCountdown}s</span>
          </Button>
        ) : task.mode === "join" ? (
          <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openTelegramChannel(task.url);
              }}
              className="text-[10.5px] sm:text-[11.5px] text-[var(--g)] font-bold px-1.5 sm:px-2 py-1.5 rounded-[10px] bg-[rgba(0,216,132,0.12)] border border-[rgba(0,216,132,0.35)] hover:bg-[rgba(0,216,132,0.25)] active:scale-95 transition-all flex items-center gap-0.5"
              title="Open channel in Telegram"
            >
              <span>Join</span>
              <span className="text-[9.5px]">↗</span>
            </button>
            <Button
              variant="sm"
              onClick={(e) => onAction({ ...task, state: "pending" }, e)}
              className="font-black px-2.5 sm:px-3 py-1.5 shadow-sm text-[11px] sm:text-[12px]"
            >
              Verify
            </Button>
          </div>
        ) : (
          <Button
            variant="sm"
            onClick={(e) => onAction(task, e)}
            className=""
          >
            {task.mode === "guild" || task.id === 104
              ? hasCountry
                ? "Claim"
                : "Join"
              : task.mode === "ad"
              ? "Watch"
              : task.mode === "popup"
              ? "Visit"
              : task.mode === "social_verify"
              ? task.state === "pending"
                ? "Verify"
                : "Follow"
              : task.mode === "link"
              ? "Visit"
              : task.mode === "referral"
              ? (task.progress || 0) >= (task.need || 1)
                ? "Claim"
                : "Invite"
              : task.state === "pending"
              ? "Verify"
              : "Start"}
          </Button>
        )}
      </div>
    </div>
  );
}
