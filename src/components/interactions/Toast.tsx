"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface ToastProps {
  message: string | null;
  type?: "ok" | "err" | "";
}

export function Toast({ message, type = "" }: ToastProps) {
  if (!message) return null;

  return (
    <div
      className={cn(
        "fixed bottom-[calc(var(--nav-h)+18px)] left-1/2 -translate-x-1/2 z-[998] max-w-[88vw] text-center px-[18px] py-3 rounded-[14px] text-[13px] font-bold shadow-[0_10px_26px_rgba(0,0,0,0.6)] border border-[#71302A] bg-[#2B100F] text-[var(--text)] pointer-events-none transition-all duration-300 animate-burst",
        type === "err" && "border-[#FF4D55] bg-[#3A1012] text-[#FFB0B4]",
        type === "ok" && "border-[#00D884] bg-[#0E281D] text-[#85FFC7]"
      )}
    >
      {message}
    </div>
  );
}

