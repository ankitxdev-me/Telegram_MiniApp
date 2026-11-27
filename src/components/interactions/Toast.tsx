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
        "fixed bottom-[calc(var(--nav-h)+18px)] left-1/2 -translate-x-1/2 z-[998] max-w-[88vw] text-center px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border border-[#71302A] bg-[#2B100F] text-[var(--text)] pointer-events-none transition-opacity duration-200",
        type === "err" && "border-[#FF4D55] bg-[#3A1012] text-[#FFB0B4]",
        type === "ok" && "border-[#00D884] bg-[#0E281D] text-[#85FFC7]"
      )}
    >
      {message}
    </div>
  );
}

