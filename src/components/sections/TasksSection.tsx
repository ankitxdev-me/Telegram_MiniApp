"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Task, TaskCategory, DailyCheckin, User } from "@/types";
import { StreakTracker } from "@/components/ui/StreakTracker";
import { TaskRow } from "@/components/ui/TaskRow";
import { Button } from "@/components/ui/Button";
import { fmtU } from "@/lib/utils";

interface TasksSectionProps {
  user: User;
  tasks: Task[];
  checkin: DailyCheckin;
  categories: TaskCategory[];
  onTaskAction: (task: Task, e: React.MouseEvent<HTMLButtonElement>) => void;
  onClaimCheckin: (e: React.MouseEvent<HTMLButtonElement>) => void;
  visitingTasks?: Record<number, number>;
}

const stateOrder: Record<string, number> = {
  available: 0,
  pending: 0,
  cooldown: 1,
  review: 1,
  done: 2,
};

// Strictly Type 1: Channel Joining Tasks (Mandatory for Referral Rewards)
export function isChannelJoinTask(task: Task): boolean {
  return task.mode === "join";
}

export function TasksSection({
  user,
  tasks,
  checkin,
  categories,
  onTaskAction,
  onClaimCheckin,
  visitingTasks = {},
}: TasksSectionProps) {
  const [selectedCat, setSelectedCat] = useState<string>("all");

  const filteredTasks = tasks.filter((t) => selectedCat === "all" || t.category === selectedCat);

  // 1. Channel Joining Tasks (Section 1)
  const channelTasks = filteredTasks.filter(isChannelJoinTask);
  const liveChannelTasks = channelTasks
    .filter((t) => t.state !== "done")
    .sort((a, b) => stateOrder[a.state] - stateOrder[b.state]);
  const doneChannelTasks = channelTasks.filter((t) => t.state === "done");

  // 2. Earn More Section (Section 2: Ads, Visit Links, Checkin, Guilds, etc.)
  const earnTasks = filteredTasks.filter((t) => !isChannelJoinTask(t));
  const isRepeatableTask = (t: Task) => t.category !== "special" && (t.mode === "ad" || t.mode === "popup");
  const liveEarnTasks = earnTasks
    .filter((t) => t.state !== "done" || isRepeatableTask(t))
    .sort((a, b) => stateOrder[a.state] - stateOrder[b.state]);
  const doneEarnTasks = earnTasks.filter((t) => t.state === "done" && !isRepeatableTask(t));

  const showCheckin = selectedCat === "all" || selectedCat === "daily";
  const hasCountry = !!user.country;

  const hasAnyTasks = channelTasks.length > 0 || earnTasks.length > 0 || showCheckin;

  return (
    <div className="px-4 py-1.5 pb-6">
      {/* 1. Streak Tracker */}
      <StreakTracker checkin={checkin} />

      {/* 2. Category Chips */}
      <div className="flex gap-2 overflow-x-auto py-4 scrollbar-none">
        {categories.map((cat) => {
          const isActive = selectedCat === cat.code;
          return (
            <button
              key={cat.code}
              onClick={() => setSelectedCat(cat.code)}
              className={`flex-shrink-0 py-2.5 px-4 rounded-[12px] text-[13px] font-extrabold transition-all ${
                isActive
                  ? "bg-[var(--g)] text-[var(--gtxt)] border border-[var(--g)] shadow-[0_4px_14px_rgba(0,216,132,0.35)]"
                  : "bg-[var(--card2)] text-[var(--muted)] border border-[#51201B] hover:text-[var(--text)]"
              }`}
            >
              {cat.title}
            </button>
          );
        })}
      </div>

      {/* 3. Main Tasks Container */}
      <div className="space-y-4">
        {/* ================= SECTION 1: CHANNEL JOINING TASKS (MANDATORY) ================= */}
        {channelTasks.length > 0 && (
          <div className="animate-fadeUp">
            {/* Channel Section Header */}
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[11px] bg-gradient-to-br from-[#063B2A] to-[#140807] border border-[#00D884]/40 flex items-center justify-center flex-shrink-0 shadow-[0_0_12px_rgba(0,216,132,0.18)]">
                  <svg className="w-4 h-4 text-[#00D884] fill-current" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[14.5px] font-black text-white tracking-wide">
                      Channel Joining Tasks
                    </h3>
                    <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                      Mandatory
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A6B8AE] font-medium truncate">
                    Must join all channels to unlock referral rewards
                  </p>
                </div>
              </div>
            </div>

            {/* Live Channel Tasks */}
            {liveChannelTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onAction={onTaskAction}
                hasCountry={hasCountry}
                visitingCountdown={visitingTasks[task.id]}
              />
            ))}

            {/* Done Channel Tasks */}
            {doneChannelTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onAction={onTaskAction}
                hasCountry={hasCountry}
                visitingCountdown={visitingTasks[task.id]}
                mini
              />
            ))}
          </div>
        )}

        {/* ================= FESTIVE SECTION DIVIDER ================= */}
        {channelTasks.length > 0 && (earnTasks.length > 0 || showCheckin) && (
          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#301714]"></div>
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-wider">
              <span className="bg-[#140807] px-3 text-[#A6B8AE] flex items-center gap-1.5 border border-[#51201B] rounded-full shadow-sm">
                <span>❄️</span>
                <span>EARN MORE ACTIVITIES</span>
                <span>❄️</span>
              </span>
            </div>
          </div>
        )}

        {/* ================= SECTION 2: EARN MORE SECTION ================= */}
        {(earnTasks.length > 0 || showCheckin) && (
          <div className="animate-fadeUp">
            {/* Earn Section Header */}
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[11px] bg-gradient-to-br from-[#301714] to-[#140807] border border-[#FFC247]/40 flex items-center justify-center flex-shrink-0 text-sm shadow-[0_0_12px_rgba(255,194,71,0.18)]">
                  🎁
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[14.5px] font-black text-white tracking-wide">
                      Earn More Section
                    </h3>
                    <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                      Extra Rewards
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A6B8AE] font-medium truncate">
                    Watch ads & visit links to earn extra USDT & points
                  </p>
                </div>
              </div>
            </div>

            {/* Unclaimed Daily Check-in */}
            {showCheckin && !checkin.checked_today && (() => {
              const nextDay = (checkin.completed_days % 7) + 1;
              const isDay7 = nextDay === 7;
              const dailyReward = checkin.reward_usdt || 0.20;
              const extraStreakBonus = isDay7 ? (checkin.day7_reward_usdt !== undefined ? checkin.day7_reward_usdt : 2.00) : 0;

              return (
                <div className={`flex items-center gap-3.5 p-3.5 mb-3.5 rounded-[18px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border ${
                  isDay7 ? "border-amber-500/60 shadow-[0_0_15px_rgba(245,158,11,0.25)]" : "border-[#51201B] hover:border-[#71302A] shadow-[0_2px_12px_rgba(0,0,0,0.28)]"
                } animate-fadeUp`}>
                  <div className={`w-[54px] h-[54px] rounded-[16px] ${isDay7 ? "bg-amber-950/40 border border-amber-500/50" : "bg-[var(--card3)] border border-[#71302A]"} flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm`}>
                    <Image
                      src={isDay7 ? "/assets/referral_gift.webp" : "/assets/task_daily.webp"}
                      alt="Daily Check-in"
                      width={54}
                      height={54}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                  <div className="flex-1 min-w-0 pr-1">
                    <div className="text-[14.5px] font-extrabold text-[var(--text)] flex items-center gap-1.5 leading-snug">
                      <span>Daily Check-in</span>
                      {isDay7 && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-black shadow-sm animate-pulse">
                          +${fmtU(extraStreakBonus)} Extra Bonus!
                        </span>
                      )}
                    </div>
                    <div className={`text-[13px] ${isDay7 ? "text-amber-300" : "text-[var(--g)]"} font-extrabold mt-0.5`}>
                      +{fmtU(dailyReward)} USDT
                      {isDay7 && (
                        <span className="text-amber-400 font-black ml-1.5">
                          + {fmtU(extraStreakBonus)} USDT Bonus
                        </span>
                      )}
                      {hasCountry && (
                        <i className="not-italic text-[var(--muted)] font-semibold ml-1.5 text-[11.5px]">
                          +{checkin.reward_points || 5} pts
                        </i>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-1">
                      Day {nextDay} of 7 {isDay7 ? "(Completes 7-Day Streak!)" : ""}
                    </div>
                  </div>
                  <Button variant="sm" onClick={onClaimCheckin}>
                    Claim
                  </Button>
                </div>
              );
            })()}

            {/* Live Earn Tasks */}
            {liveEarnTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onAction={onTaskAction}
                hasCountry={hasCountry}
                visitingCountdown={visitingTasks[task.id]}
              />
            ))}

            {/* Claimed Daily Check-in */}
            {showCheckin && checkin.checked_today && (
              <div className="flex items-center gap-2.5 py-1.5 px-3 mb-1.5 rounded-[12px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[var(--line2)] opacity-70">
                <div className="w-7 h-7 rounded-[9px] bg-[var(--card3)] border border-[var(--line)] flex items-center justify-center flex-shrink-0 overflow-hidden">
                  <Image
                    src="/assets/task_daily.webp"
                    alt="Daily Check-in"
                    width={28}
                    height={28}
                    className="w-full h-full object-contain p-0.5"
                  />
                </div>
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <div className="text-[12.5px] font-extrabold text-[var(--text)] truncate">Daily Check-in</div>
                  <div className="text-[11.5px] text-[var(--g)] font-extrabold whitespace-nowrap">
                    +{fmtU(checkin.reward_usdt)} USDT
                  </div>
                </div>
                <span className="chip-base chip-ok py-0.5 px-2 text-[10.5px]">Done</span>
              </div>
            )}

            {/* Done Earn Tasks */}
            {doneEarnTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onAction={onTaskAction}
                hasCountry={hasCountry}
                visitingCountdown={visitingTasks[task.id]}
                mini
              />
            ))}
          </div>
        )}

        {/* Empty state if nothing in current category */}
        {!hasAnyTasks && (
          <div className="text-center py-12 px-4 rounded-[16px] bg-[var(--card)] border border-[#51201B]">
            <div className="text-3xl mb-2">🎁</div>
            <div className="text-sm font-bold text-white">No tasks available in this category</div>
            <div className="text-xs text-[var(--muted)] mt-1">Check back later or explore other categories</div>
          </div>
        )}
      </div>
    </div>
  );
}
