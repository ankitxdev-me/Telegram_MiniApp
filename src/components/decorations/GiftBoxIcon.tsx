"use client";

import React from "react";

interface GiftBoxIconProps {
  className?: string;
  size?: number;
}

export function GiftBoxIcon({ className = "", size = 32 }: GiftBoxIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Box Base (Deep Festive Red with dark shading) */}
      <rect x="5" y="14" width="26" height="19" rx="3.5" fill="#D71920" />
      <rect x="5" y="14" width="13" height="19" rx="3.5" fill="#BA1219" />
      {/* Box Lid */}
      <rect x="3" y="10" width="30" height="7" rx="2.5" fill="#E82830" />
      <rect x="3" y="10" width="15" height="7" rx="2.5" fill="#D71920" />

      {/* Vertical Golden Ribbon */}
      <rect x="15.5" y="10" width="5" height="23" fill="#FFC247" />
      <rect x="15.5" y="10" width="2" height="23" fill="#FFD77A" />

      {/* Horizontal Golden Ribbon on Lid */}
      <rect x="3" y="12" width="30" height="2.5" fill="#FFC247" opacity="0.3" />

      {/* Golden Ribbon Bow on Top */}
      <path
        d="M18,10 C14,4 7,6 11,9.5 C14,11 17,10 18,10 Z"
        fill="#FFC247"
        stroke="#B87916"
        strokeWidth="0.8"
      />
      <path
        d="M18,10 C22,4 29,6 25,9.5 C22,11 19,10 18,10 Z"
        fill="#FFC247"
        stroke="#B87916"
        strokeWidth="0.8"
      />
      {/* Ribbon Knot */}
      <circle cx="18" cy="10" r="2.2" fill="#FFE082" stroke="#B87916" strokeWidth="0.8" />
    </svg>
  );
}

