"use client";

import React from "react";
import Image from "next/image";
import { User, Task, Transaction, TabId, DailyCheckin } from "@/types";
import { fmtU } from "@/lib/utils";
import { Flag } from "@/components/ui/Flag";
import { TaskRow } from "@/components/ui/TaskRow";
import { TransactionRow } from "@/components/ui/TransactionRow";
import { Button } from "@/components/ui/Button";
import { SnowCap } from "@/components/decorations/SnowCap";
import { ChristmasTrees } from "@/components/decorations/ChristmasTrees";
import { GiftBoxIcon } from "@/components/decorations/GiftBoxIcon";

interface HomeSectionProps {
  user: User;
  tasks: Task[];
  checkin: DailyCheckin;
  transactions: Transaction[];
  isBalanceHidden: boolean;
  onToggleHideBalance: () => void;
  onGoTab: (tab: TabId) => void;
  onOpenTransactionsModal: () => void;
  onTaskAction: (task: Task, e: React.MouseEvent<HTMLButtonElement>) => void;
  onClaimCheckin: (e: React.MouseEvent<HTMLButtonElement>) => void;
  visitingTasks?: Record<number, number>;
}

export function HomeSection({
  user,
  tasks,
  checkin,
  transactions,
  isBalanceHidden,
  onToggleHideBalance,
  onGoTab,
  onOpenTransactionsModal,
  onTaskAction,
  onClaimCheckin,
  visitingTasks = {},
}: HomeSectionProps) {
  const displayBal = isBalanceHidden ? "••••" : fmtU(user.balance_usdt);
  const displayUsd = isBalanceHidden ? "••••" : fmtU(user.balance_usdt);

  const country = user.country;
  const activeTasks = tasks.filter((t) => t.state === "available" || t.state === "pending" || t.mode === "ad" || t.mode === "popup").slice(0, 3);

  return (
    <div className="px-4 py-1.5 pb-6">
      {/* 1. Balance Card */}
      <div className="card-base p-[18px] mt-1.5 relative overflow-hidden animate-fadeUp">
        {/* Soft Decorative Snow Cap */}
        <SnowCap variant="card" />

        <div className="absolute -right-[40px] -top-[40px] w-[180px] h-[180px] rounded-full bg-[radial-gradient(circle,rgba(215,25,32,0.18),transparent_70%)] pointer-events-none" />

        <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--muted)] relative z-10">
          Wallet Balance
          <button
            onClick={onToggleHideBalance}
            className="flex items-center justify-center p-0.5 text-[var(--muted)] hover:text-[var(--text)] transition-colors"
            aria-label="Toggle balance visibility"
          >
            <svg className="w-[17px] h-[17px] stroke-[var(--muted)] fill-none stroke-[2]" viewBox="0 0 24 24">
              {isBalanceHidden ? (
                <>
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </>
              ) : (
                <>
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between mt-2 relative z-10">
          <div className="flex items-center gap-3">
            <Image
              src="/assets/usdt_coin.png"
              alt="USDT Coin"
              width={96}
              height={96}
              className="w-[88px] h-[88px] object-contain animate-floaty flex-shrink-0 filter drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
            />
            <div>
              <div className="text-[32px] font-extrabold leading-none tracking-[-0.6px] text-[var(--text)]">
                <span>{displayBal}</span>
                <small className="text-[17px] text-[var(--g)] ml-1.5 font-extrabold">USDT</small>
              </div>
              <div className="text-[12.5px] text-[var(--muted)] mt-1.5 font-semibold">
                ≈ ${displayUsd}
              </div>
            </div>
          </div>

          {/* Festive Christmas Cabin Asset */}
          <div className="relative w-[146px] h-[98px] -mr-2 -my-2.5 flex-shrink-0 pointer-events-none select-none overflow-hidden">
            <Image
              src="/assets/amount_image.png"
              alt="Christmas Cabin"
              fill
              className="object-contain object-right drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
              style={{
                WebkitMaskImage: "radial-gradient(ellipse at 70% 55%, rgba(0,0,0,1) 68%, rgba(0,0,0,0) 100%)",
                maskImage: "radial-gradient(ellipse at 70% 55%, rgba(0,0,0,1) 68%, rgba(0,0,0,0) 100%)",
              }}
              priority
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-4 relative z-10">
          <Button variant="dark" onClick={() => onGoTab("tasks")} className="p-[12.5px] flex items-center justify-center gap-2">
            <GiftBoxIcon size={18} />
            Earn Gifts
          </Button>
          <Button onClick={() => onGoTab("withdraw")} className="p-[12.5px] flex items-center justify-center gap-2">
            <svg className="w-[18px] h-[18px] stroke-currentColor fill-none stroke-[2.2]" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M2 10h20" />
            </svg>
            Withdraw
          </Button>
        </div>
      </div>

      {/* 2. Country Preview Row */}
      <div
        onClick={() => onGoTab("country")}
        className="card-base flex items-center gap-3 p-[13px_15px] mt-3.5 cursor-pointer active:opacity-80 transition-opacity animate-fadeUp"
      >
        <Flag code={country?.code} className="w-[42px] h-[42px]" />
        <div className="flex-1 min-w-0">
          <div className="text-[11.5px] text-[var(--muted)] font-semibold">Your Country</div>
          <div className="text-[16px] font-extrabold text-[var(--text)] mt-px truncate">
            {country ? `${country.name} ›` : "Choose your country ›"}
          </div>
        </div>
        {country && (
          <div className="text-right pr-1">
            <div className="text-[11.5px] text-[var(--muted)] font-semibold">Rank</div>
            <div className="text-[16px] font-extrabold text-[var(--text)]">
              {country.rank > 0 ? `#${country.rank}` : "Unranked"}
            </div>
          </div>
        )}
        <Image
          src="/assets/country_crown.webp"
          alt="Crown"
          width={42}
          height={42}
          className="w-[42px] h-[42px] object-contain filter drop-shadow-[0_2px_8px_rgba(255,194,71,0.3)]"
        />
      </div>

      {/* 3. Guild Promotional Banner */}
      <div className="card-base p-4 mt-3.5 flex items-center gap-1.5 relative overflow-hidden min-h-[176px] animate-fadeUp">
        {/* Soft Decorative Snow Cap */}
        <SnowCap variant="card" />

        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_50%,rgba(215,25,32,0.18),transparent_62%)] pointer-events-none" />
        <Image
          src="/assets/country_globe.webp"
          alt="Globe"
          width={210}
          height={210}
          className="w-[52%] max-w-[210px] object-contain relative animate-floaty filter drop-shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
        />
        <div className="relative flex-1 pl-1">
          {country ? (
            <>
              <h3 className="text-[20px] font-extrabold leading-[1.08] tracking-[-0.3px] text-[var(--text)]">
                Christmas
                <br />
                <span className="text-[var(--gold)] italic font-bold">Rewards Guild</span>
              </h3>
              <p className="text-[11px] text-[var(--muted)] my-2 mb-3 leading-[1.4] font-semibold">
                {country.members.toLocaleString()} members • {country.points.toLocaleString()} guild points. Keep earning to climb the ranks.
              </p>
              <Button
                variant="sm"
                onClick={() => onGoTab("country")}
                className="py-2 px-3.5 text-[13px] w-auto inline-flex rounded-[11px]"
              >
                Open Guild
              </Button>
            </>
          ) : (
            <>
              <h3 className="text-[20px] font-extrabold leading-[1.08] tracking-[-0.3px] text-[var(--text)]">
                Christmas
                <br />
                <span className="text-[var(--gold)] italic font-bold">Rewards Guild</span>
              </h3>
              <p className="text-[11px] text-[var(--muted)] my-2 mb-3 leading-[1.4] font-semibold">
                Join a festive guild, complete tasks, earn points, and climb the global rankings!
              </p>
              <Button
                variant="sm"
                onClick={() => onGoTab("country")}
                className="py-2 px-3.5 text-[13px] w-auto inline-flex rounded-[11px]"
              >
                Join Guild
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 3.5 Join NFT Program Banner */}
      <div className="card-base p-4 mt-3.5 flex items-center gap-3 relative overflow-hidden animate-fadeUp border border-[#0098EA]/35">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_30%,rgba(0,152,234,0.16),transparent_65%)] pointer-events-none" />
        <div className="w-[74px] h-[74px] rounded-[18px] bg-gradient-to-br from-[#062E46] to-[#1A0B0A] border border-[#0098EA]/45 flex items-center justify-center flex-shrink-0 relative z-10 shadow-[0_4px_14px_rgba(0,152,234,0.22)]">
          <Image
            src="/assets/gift_box_3d.webp"
            alt="NFT Program"
            width={56}
            height={56}
            className="w-[54px] h-[54px] object-contain animate-floaty"
          />
        </div>
        <div className="flex-1 min-w-0 relative z-10">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-black text-white leading-tight">
              Join <span className="text-[#5AC8FA]">NFT Program</span>
            </h3>
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[#0098EA]/20 text-[#5AC8FA] border border-[#0098EA]/40 uppercase">
              TON &amp; BSC
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted)] my-1.5 leading-[1.35] font-semibold">
            Connect your wallet, collect limited-edition NFTs, and view all NFT holders.
          </p>
          <Button
            variant="sm"
            onClick={() => onGoTab("nft")}
            className="py-1.5 px-3.5 text-[12.5px] w-auto inline-flex rounded-[10px] bg-[#0098EA] text-white hover:opacity-90"
          >
            Join NFT Program ›
          </Button>
        </div>
      </div>

      {/* 4. Today's Tasks */}
      <div className="flex items-center justify-between mt-[22px] mx-0.5 mb-3">
        <div className="text-[17px] font-extrabold text-[var(--text)]">Today&apos;s Tasks</div>
        <button
          onClick={() => onGoTab("tasks")}
          className="text-[13px] font-bold text-[var(--g)] hover:underline"
        >
          See All ›
        </button>
      </div>

      <div>
        {/* Daily Checkin Row */}
        {!checkin.checked_today ? (() => {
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
                  {country && (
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
        })() : (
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

        {/* Top Active Tasks */}
        {activeTasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onAction={onTaskAction}
            hasCountry={!!country}
            visitingCountdown={visitingTasks[task.id]}
          />
        ))}
      </div>

      {/* 5. Recent Transactions */}
      <div className="flex items-center justify-between mt-[22px] mx-0.5 mb-3">
        <div className="text-[17px] font-extrabold text-[var(--text)]">Recent Transactions</div>
        <button
          onClick={onOpenTransactionsModal}
          className="text-[13px] font-bold text-[var(--g)] hover:underline"
        >
          See All ›
        </button>
      </div>

      <div className="card-base px-3.5 py-1">
        {transactions.length ? (
          transactions.slice(0, 4).map((tx, idx) => (
            <TransactionRow key={tx.id || idx} transaction={tx} />
          ))
        ) : (
          <div className="text-center py-5 text-[var(--muted)] text-[13px] font-semibold">
            <b>No transactions yet</b>
            <div className="text-xs mt-1">Complete a task to earn your first USDT.</div>
          </div>
        )}
      </div>

      {/* Bottom Festive Landscape */}
      <ChristmasTrees className="mt-5 -mb-3 opacity-90" />
    </div>
  );
}

