import React from "react";
import { cn } from "@/lib/utils";

interface ChipProps {
  variant?: "ok" | "warn" | "mute" | "bad";
  children: React.ReactNode;
  className?: string;
}

export function Chip({ variant = "mute", children, className }: ChipProps) {
  const variantClass = {
    ok: "chip-ok",
    warn: "chip-warn",
    mute: "chip-mute",
    bad: "chip-bad",
  }[variant];

  return <span className={cn("chip-base", variantClass, className)}>{children}</span>;
}

