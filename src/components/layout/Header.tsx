"use client";

import React from "react";
import Image from "next/image";
import { TabId } from "@/types";

interface HeaderProps {
  currentTab: TabId;
  onGoTab: (tab: TabId) => void;
  onRefresh: () => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

export function Header({ currentTab, onGoTab, onRefresh, isAdmin, onOpenAdmin }: HeaderProps) {
  if (currentTab === "home") {
    return (
      <header className="flex items-center justify-between gap-3 px-4 pt-[max(24px,calc(18px+env(safe-area-inset-top)))] pb-3 sticky top-0 z-40 bg-gradient-to-b from-[#140807] via-[#140807]/95 to-transparent">
        <div className="flex items-center gap-3 min-w-0">
          <Image
            src="/assets/usdt_coin.png"
            alt="USDT Coin"
            width={54}
            height={54}
            className="w-[50px] h-[50px] object-contain filter drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] flex-shrink-0 animate-floaty"
            priority
          />
          <div className="min-w-0">
            <div className="text-[18px] font-black tracking-tight text-[var(--text)] flex items-center gap-1.5 truncate">
              <span>USDT</span>
              <span className="text-[var(--gold)] italic font-bold">Christmas Wallet</span>
            </div>
            <div className="text-[10px] font-extrabold text-[var(--muted)] tracking-[1px] mt-0.5 truncate">
              EARN ✦ COLLECT ✦ CELEBRATE REWARDS
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 relative z-50 flex-shrink-0">
          {isAdmin && (
            <button
              onClick={onOpenAdmin}
              className="h-10 px-3 rounded-[13px] bg-gradient-to-r from-[#D71920] to-[#9F1018] border border-[#FFC247] flex items-center gap-1.5 text-white font-black text-[12px] shadow-[0_0_14px_rgba(255,194,71,0.4)] active:scale-90 transition-transform cursor-pointer"
              title="Admin Control Panel"
            >
              <span className="text-sm">👑</span>
              <span>Admin</span>
            </button>
          )}
          <button
            onClick={onRefresh}
            className="w-10 h-10 rounded-[13px] bg-[var(--card2)] border border-[#71302A] flex items-center justify-center flex-shrink-0 transition-transform active:scale-90 shadow-[0_2px_8px_rgba(0,0,0,0.4)] hover:border-[#00D884]"
            aria-label="Refresh"
          >
            <svg className="w-[19px] h-[19px] stroke-[var(--text)] fill-none stroke-[2.2]" viewBox="0 0 24 24">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
          </button>
        </div>
      </header>
    );
  }

  const titles: Record<Exclude<TabId, "home">, { title: string; sub?: string }> = {
    tasks: { title: "Tasks", sub: "Complete festive tasks and earn USDT" },
    country: { title: "Country Guild", sub: "United People • Stronger Together" },
    refer: { title: "Refer & Earn", sub: "Invite friends, grow your country and earn USDT" },
    withdraw: { title: "Withdraw", sub: "Withdraw your USDT balance to Trust Wallet" },
    nft: { title: "NFT Program", sub: "Collect limited-edition NFTs with TON & BSC" },
  };

  const info = titles[currentTab as Exclude<TabId, "home">];

  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-[max(24px,calc(18px+env(safe-area-inset-top)))] pb-3 sticky top-0 z-40 bg-gradient-to-b from-[#140807] via-[#140807]/95 to-transparent">
      {/* Left Back Button */}
      <button
        onClick={() => onGoTab("home")}
        className="w-10 h-10 rounded-[13px] bg-[var(--card2)] border border-[#71302A] flex items-center justify-center flex-shrink-0 transition-transform active:scale-90 shadow-[0_2px_8px_rgba(0,0,0,0.4)] relative z-50 hover:border-[#00D884]"
        aria-label="Back to Home"
      >
        <svg className="w-[19px] h-[19px] stroke-[var(--text)] fill-none stroke-[2.4]" viewBox="0 0 24 24">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      {/* Center Title & Subtitle with proper clearance */}
      <div className="flex-1 text-center min-w-0 px-2 py-0.5">
        <div className="text-[18px] font-black tracking-tight text-[var(--text)] leading-tight truncate">
          {info.title}
        </div>
        {info.sub && (
          <div className="text-[11.5px] text-[var(--muted)] mt-1 font-semibold leading-normal truncate">
            {info.sub}
          </div>
        )}
      </div>

      {/* Right Action (Admin or balanced spacer) */}
      <div className="flex items-center justify-end relative z-50 flex-shrink-0">
        {isAdmin ? (
          <button
            onClick={onOpenAdmin}
            className="h-10 px-3 rounded-[13px] bg-gradient-to-r from-[#D71920] to-[#9F1018] border border-[#FFC247] flex items-center gap-1.5 text-white font-black text-[12px] shadow-[0_0_12px_rgba(255,194,71,0.35)] active:scale-90 transition-transform cursor-pointer"
            title="Admin Control Panel"
          >
            <span>👑</span>
            <span>Admin</span>
          </button>
        ) : (
          <div className="w-10 h-10" />
        )}
      </div>
    </header>
  );
}
