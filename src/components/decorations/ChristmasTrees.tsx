"use client";

import React from "react";

export function ChristmasTrees({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative w-full h-[65px] pointer-events-none overflow-hidden select-none z-10 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 600 65"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        {/* Soft background snowy hill */}
        <path
          d="M0,35 Q150,15 300,28 Q450,12 600,32 L600,65 L0,65 Z"
          fill="#1C0908"
          opacity="0.8"
        />

        {/* Far Pine Trees (Left) */}
        <polygon points="40,15 30,38 50,38" fill="#063222" />
        <polygon points="40,25 24,50 56,50" fill="#08422E" />
        <path d="M40,15 L33,30 Q40,32 47,30 Z" fill="#FFFFFF" opacity="0.85" />
        <path d="M40,25 L28,42 Q40,44 52,42 Z" fill="#FFFFFF" opacity="0.85" />

        <polygon points="75,20 66,42 84,42" fill="#073B28" />
        <polygon points="75,32 60,54 90,54" fill="#0A4D35" />
        <path d="M75,20 L68,34 Q75,36 82,34 Z" fill="#FFFFFF" opacity="0.85" />

        {/* Far Pine Trees (Right) */}
        <polygon points="525,18 515,40 535,40" fill="#073B28" />
        <polygon points="525,30 508,52 542,52" fill="#0A4D35" />
        <path d="M525,18 L518,32 Q525,34 532,32 Z" fill="#FFFFFF" opacity="0.85" />

        <polygon points="560,12 550,34 570,34" fill="#063222" />
        <polygon points="560,22 542,46 578,46" fill="#08422E" />
        <path d="M560,12 L553,26 Q560,28 567,26 Z" fill="#FFFFFF" opacity="0.85" />

        {/* Foreground snow bank */}
        <path
          d="M0,45 Q120,32 250,42 Q380,28 500,40 Q550,35 600,44 L600,65 L0,65 Z"
          fill="#FFFFFF"
          opacity="0.95"
        />
        <path
          d="M0,48 Q120,35 250,45 Q380,31 500,43 Q550,38 600,47 L600,65 L0,65 Z"
          fill="#E8F2FC"
        />
      </svg>
    </div>
  );
}

