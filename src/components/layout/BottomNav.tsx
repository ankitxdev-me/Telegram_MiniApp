"use client";

import React from "react";
import { TabId } from "@/types";
import { SnowCap } from "@/components/decorations/SnowCap";
import { GiftBoxIcon } from "@/components/decorations/GiftBoxIcon";

interface BottomNavProps {
  currentTab: TabId;
  onGoTab: (tab: TabId) => void;
}

export function BottomNav({ currentTab, onGoTab }: BottomNavProps) {
  return (
    <nav className="h-[76px] w-full grid grid-cols-5 items-center relative bg-[linear-gradient(180deg,#21100F,#0E0606)] border-t border-[#51201B] pb-[env(safe-area-inset-bottom)] flex-shrink-0 z-30 shadow-[0_-10px_35px_rgba(0,0,0,0.7)] rounded-t-[22px]">
      {/* Decorative Wavy Snow Cap on Top Edge */}
      <SnowCap variant="nav" />

      {/* 1. Home */}
      <button
        data-nav="home"
        onClick={() => onGoTab("home")}
        className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors active:scale-90 relative z-10 ${
          currentTab === "home" ? "text-[var(--g)]" : "text-[var(--muted)]"
        }`}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-300 ${
            currentTab === "home" ? "-translate-y-0.5 scale-110" : ""
          }`}
        >
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        <span className="text-[10.5px] font-bold tracking-tight">Home</span>
      </button>

      {/* 2. Tasks */}
      <button
        data-nav="tasks"
        onClick={() => onGoTab("tasks")}
        className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors active:scale-90 relative z-10 ${
          currentTab === "tasks" ? "text-[var(--g)]" : "text-[var(--muted)]"
        }`}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-300 ${
            currentTab === "tasks" ? "-translate-y-0.5 scale-110" : ""
          }`}
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
        <span className="text-[10.5px] font-bold tracking-tight">Tasks</span>
      </button>

      {/* 3. Center Rewards / Guild - Elevated with Festive Gift Box */}
      <button
        data-nav="country"
        onClick={() => onGoTab("country")}
        aria-label="Rewards"
        className="relative h-full flex flex-col items-center justify-end pb-2 group active:scale-95 z-20"
      >
        <div className="absolute -top-[26px] w-16 h-16 rounded-full bg-[radial-gradient(circle_at_35%_25%,#4A1715,#1B0908)] border-[2.5px] border-[var(--gold)] flex items-center justify-center animate-[pulseGold_2.8s_infinite] shadow-[0_0_20px_rgba(255,194,71,0.45)] transition-transform group-active:scale-90">
          <GiftBoxIcon size={33} className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]" />
        </div>
        <span
          className={`text-[10.5px] font-extrabold tracking-tight ${
            currentTab === "country" ? "text-[var(--gold)]" : "text-[var(--muted)]"
          }`}
        >
          Rewards
        </span>
      </button>

      {/* 4. Refer */}
      <button
        data-nav="refer"
        onClick={() => onGoTab("refer")}
        className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors active:scale-90 relative z-10 ${
          currentTab === "refer" ? "text-[var(--g)]" : "text-[var(--muted)]"
        }`}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-300 ${
            currentTab === "refer" ? "-translate-y-0.5 scale-110" : ""
          }`}
        >
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span className="text-[10.5px] font-bold tracking-tight">Refer</span>
      </button>

      {/* 5. Withdraw */}
      <button
        data-nav="withdraw"
        onClick={() => onGoTab("withdraw")}
        className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors active:scale-90 relative z-10 ${
          currentTab === "withdraw" ? "text-[var(--g)]" : "text-[var(--muted)]"
        }`}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-300 ${
            currentTab === "withdraw" ? "-translate-y-0.5 scale-110" : ""
          }`}
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M2 10h20" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </svg>
        <span className="text-[10.5px] font-bold tracking-tight">Withdraw</span>
      </button>
    </nav>
  );
}
