"use client";

import React, { useEffect } from "react";
import { cn } from "@/lib/utils";

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export function BottomSheet({ isOpen, onClose, children, className }: BottomSheetProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className={cn(
        "fixed inset-0 bg-black/80 z-[100] flex items-end justify-center transition-opacity duration-200",
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      )}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "bg-gradient-to-b from-[#301714] to-[#160B0A] border border-[#71302A] border-b-0 rounded-t-[26px] p-5 pb-[calc(24px+env(safe-area-inset-bottom))] w-full max-w-[480px] max-h-[86vh] overflow-y-auto transform transition-transform duration-300 ease-out shadow-[0_-10px_35px_rgba(0,0,0,0.6)]",
          className
        )}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4" />
        {children}
      </div>
    </div>
  );
}

