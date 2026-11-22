"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Button } from "@/components/ui/Button";

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  icon?: string;
  title: string;
  message: string;
}

export function AlertModal({
  isOpen,
  onClose,
  icon = "✅",
  title,
  message,
}: AlertModalProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <div className="text-[54px] mb-1.5 leading-none">{icon}</div>
        <div className="text-[20px] font-extrabold text-[var(--text)] mb-1">{title}</div>
        <div className="text-[13.5px] text-[var(--muted)] leading-relaxed font-semibold mb-5 px-3">
          {message}
        </div>
        <Button onClick={onClose} className="w-full">
          OK
        </Button>
      </div>
    </BottomSheet>
  );
}

