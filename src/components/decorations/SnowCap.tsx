"use client";

import React from "react";

interface SnowCapProps {
  className?: string;
  variant?: "card" | "nav" | "compact";
}

export function SnowCap({ className = "", variant = "card" }: SnowCapProps) {
  if (variant === "nav") {
    return (
      <div
        className={`absolute top-0 left-0 right-0 h-[10px] pointer-events-none overflow-hidden z-20 ${className}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1200 40"
          preserveAspectRatio="none"
          className="w-full h-full block"
        >
          <path
            d="M0,0 L1200,0 L1200,8 Q1140,24 1080,12 Q1020,0 960,18 Q900,32 840,14 Q780,0 720,20 Q660,34 600,14 Q540,0 480,22 Q420,36 360,16 Q300,0 240,24 Q180,38 120,16 Q60,0 0,14 Z"
            fill="#FFFFFF"
            opacity="0.95"
          />
          <path
            d="M0,0 L1200,0 L1200,4 Q1140,16 1080,8 Q1020,0 960,12 Q900,22 840,9 Q780,0 720,14 Q660,24 600,10 Q540,0 480,16 Q420,26 360,11 Q300,0 240,16 Q180,26 120,11 Q60,0 0,9 Z"
            fill="#EAF4FF"
          />
        </svg>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        className={`absolute top-0 left-0 right-0 h-[8px] pointer-events-none overflow-hidden z-10 ${className}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 600 24"
          preserveAspectRatio="none"
          className="w-full h-full block filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]"
        >
          <path
            d="M0,0 L600,0 L600,6 Q540,16 480,9 Q420,2 360,14 Q300,22 240,10 Q180,2 120,16 Q60,22 0,8 Z"
            fill="#FFFFFF"
            opacity="0.95"
          />
          <path
            d="M0,0 L600,0 L600,3 Q540,10 480,5 Q420,1 360,9 Q300,14 240,6 Q180,1 120,10 Q60,14 0,5 Z"
            fill="#F0F7FF"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`absolute -top-[1px] left-0 right-0 h-[14px] pointer-events-none overflow-hidden z-10 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 800 36"
        preserveAspectRatio="none"
        className="w-full h-full block filter drop-shadow-[0_3px_5px_rgba(0,0,0,0.3)]"
      >
        {/* Soft shadow layer */}
        <path
          d="M0,0 L800,0 L800,12 Q750,28 700,16 Q640,2 580,24 Q520,38 460,18 Q400,0 340,26 Q280,40 220,19 Q160,0 100,26 Q50,38 0,14 Z"
          fill="#D6E8F7"
          opacity="0.5"
        />
        {/* Main snowy drift */}
        <path
          d="M0,0 L800,0 L800,9 Q750,23 700,13 Q640,0 580,20 Q520,33 460,15 Q400,0 340,22 Q280,35 220,16 Q160,0 100,22 Q50,33 0,11 Z"
          fill="#FFFFFF"
          opacity="0.97"
        />
        {/* Top highlight */}
        <path
          d="M0,0 L800,0 L800,4 Q750,14 700,8 Q640,0 580,12 Q520,20 460,9 Q400,0 340,13 Q280,21 220,10 Q160,0 100,13 Q50,20 0,6 Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}

