"use client";

import React, { useState } from "react";
import Image from "next/image";

interface FlagProps {
  code?: string | null;
  big?: boolean;
  className?: string;
}

export function Flag({ code, big = false, className = "" }: FlagProps) {
  const [hasError, setHasError] = useState(false);

  if (!code || code.length !== 2) {
    return (
      <div
        className={`overflow-hidden rounded-full bg-[#200D0C] border border-[#51201B] flex items-center justify-center flex-shrink-0 text-[#A68F8D] ${
          big ? "w-[72px] h-[72px]" : "w-[42px] h-[42px]"
        } ${className}`}
        title="No country joined yet"
      >
        <svg
          className="w-[58%] h-[58%] fill-current text-[#A68F8D]"
          viewBox="0 0 24 24"
        >
          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
        </svg>
      </div>
    );
  }

  const k = code.toLowerCase();
  const u = code.toUpperCase();
  const size = big ? 160 : 80;
  const dimensionClass = big ? "w-[72px] h-[72px]" : "w-[42px] h-[42px]";

  if (hasError) {
    return (
      <div
        className={`overflow-hidden rounded-full bg-[var(--card3)] border border-[var(--line)] flex items-center justify-center font-extrabold text-[var(--muted)] ${
          big ? "text-lg" : "text-xs"
        } ${dimensionClass} ${className}`}
      >
        {u}
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-full bg-[var(--card3)] border border-[var(--line)] flex items-center justify-center flex-shrink-0 ${dimensionClass} ${className}`}
    >
      <img
        src={`https://flagcdn.com/w${size}/${k}.png`}
        alt={u}
        className="w-full h-full object-cover rounded-full"
        loading="lazy"
        onError={() => setHasError(true)}
      />
    </div>
  );
}

