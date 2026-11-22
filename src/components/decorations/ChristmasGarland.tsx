"use client";

import React from "react";
import Image from "next/image";

export function ChristmasGarland() {
  return (
    <div
      className="absolute top-0 left-0 right-0 h-[115px] pointer-events-none z-20 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Top Left Realistic Pine Garland with Golden Lights & Ornament */}
      <div className="absolute -top-1 -left-1 w-[160px] h-[106px] pointer-events-none">
        <Image
          src="/assets/bd_green.png"
          alt="Christmas Garland Left"
          width={450}
          height={300}
          priority
          className="w-full h-full object-contain object-left-top filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
        />
      </div>

      {/* Top Right Realistic Pine Garland (Reversed / Mirrored) */}
      <div className="absolute -top-1 -right-1 w-[160px] h-[106px] pointer-events-none">
        <Image
          src="/assets/bd_green.png"
          alt="Christmas Garland Right"
          width={450}
          height={300}
          priority
          className="w-full h-full object-contain object-left-top scale-x-[-1] filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
        />
      </div>
    </div>
  );
}
