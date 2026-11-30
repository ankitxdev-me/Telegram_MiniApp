"use client";

import React from "react";
import Image from "next/image";
import { TabId } from "@/types";
import { SnowCap } from "@/components/decorations/SnowCap";

interface BottomNavProps {
  currentTab: TabId;
  onGoTab: (tab: TabId) => void;
}

export function BottomNav({ currentTab, onGoTab }: BottomNavProps) {
  return (
    <nav className="w-full relative bg-[linear-gradient(180deg,#21100F,#0E0606)] border-t border-[#51201B] flex-shrink-0 z-30 shadow-[0_-10px_35px_rgba(0,0,0,0.7)] rounded-t-[22px] pb-[max(env(safe-area-inset-bottom,0px),8px)] pt-1.5">
      {/* Decorative Wavy Snow Cap on Top Edge */}
      <SnowCap variant="nav" className="z-10" />

      <div className="w-full grid grid-cols-5 items-end px-1 relative z-20">
        {/* 1. Home */}
        <button
          data-nav="home"
          onClick={() => onGoTab("home")}
          className={`flex flex-col items-center justify-end h-[54px] pb-1 transition-transform active:scale-90 relative ${
            currentTab === "home" ? "text-[var(--g)]" : "text-[var(--muted)]"
          }`}
        >
          <div className="h-[26px] flex items-center justify-center">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${
                currentTab === "home" ? "scale-110" : ""
              }`}
            >
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <span className="text-[10px] sm:text-[10.5px] font-bold tracking-tight mt-1 leading-none">Home</span>
        </button>

        {/* 2. Tasks */}
        <button
          data-nav="tasks"
          onClick={() => onGoTab("tasks")}
          className={`flex flex-col items-center justify-end h-[54px] pb-1 transition-transform active:scale-90 relative ${
            currentTab === "tasks" ? "text-[var(--g)]" : "text-[var(--muted)]"
          }`}
        >
          <div className="h-[26px] flex items-center justify-center">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${
                currentTab === "tasks" ? "scale-110" : ""
              }`}
            >
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          </div>
          <span className="text-[10px] sm:text-[10.5px] font-bold tracking-tight mt-1 leading-none">Tasks</span>
        </button>

        {/* 3. Center Rewards / Guild - Elevated with Festive 3D Gift Box */}
        <button
          data-nav="country"
          onClick={() => onGoTab("country")}
          aria-label="Rewards"
          className="flex flex-col items-center justify-end h-[54px] pb-1 relative group active:scale-95"
        >
          {/* Elevated Circular Badge - Perfectly Centered */}
          <div
            className={`absolute -top-[20px] left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-full bg-[radial-gradient(circle_at_35%_25%,#4A1715,#1B0908)] border-[2px] transition-all p-1.5 flex items-center justify-center z-30 ${
              currentTab === "country"
                ? "border-[var(--gold)] shadow-[0_0_20px_rgba(255,194,71,0.65)] scale-105"
                : "border-[var(--gold)]/80 shadow-[0_4px_14px_rgba(0,0,0,0.5)] group-hover:scale-105"
            }`}
          >
            <div className="w-[34px] h-[34px] flex items-center justify-center">
              <Image
                src="/assets/gift_box_3d.webp"
                alt="Rewards"
                width={34}
                height={34}
                className="w-full h-full object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
              />
            </div>
          </div>

          {/* Spacer matching exact icon height for identical label baseline */}
          <div className="h-[26px] w-[26px]" aria-hidden="true" />
          <span
            className={`text-[10px] sm:text-[10.5px] font-extrabold tracking-tight mt-1 leading-none ${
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
          className={`flex flex-col items-center justify-end h-[54px] pb-1 transition-transform active:scale-90 relative ${
            currentTab === "refer" ? "text-[var(--g)]" : "text-[var(--muted)]"
          }`}
        >
          <div className="h-[26px] flex items-center justify-center">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${
                currentTab === "refer" ? "scale-110" : ""
              }`}
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <span className="text-[10px] sm:text-[10.5px] font-bold tracking-tight mt-1 leading-none">Refer</span>
        </button>

        {/* 5. Withdraw */}
        <button
          data-nav="withdraw"
          onClick={() => onGoTab("withdraw")}
          className={`flex flex-col items-center justify-end h-[54px] pb-1 transition-transform active:scale-90 relative ${
            currentTab === "withdraw" ? "text-[var(--g)]" : "text-[var(--muted)]"
          }`}
        >
          <div className="h-[26px] flex items-center justify-center">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              style={{ stroke: "currentColor", fill: "none", strokeWidth: 2.1 }}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${
                currentTab === "withdraw" ? "scale-110" : ""
              }`}
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M2 10h20" />
              <line x1="6" y1="15" x2="10" y2="15" />
            </svg>
          </div>
          <span className="text-[10px] sm:text-[10.5px] font-bold tracking-tight mt-1 leading-none">Withdraw</span>
        </button>
      </div>
    </nav>
  );
}
