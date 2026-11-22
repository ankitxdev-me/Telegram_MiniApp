"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Flag } from "@/components/ui/Flag";
import { Button } from "@/components/ui/Button";
import { Country } from "@/types";

interface JoinCountryModalProps {
  country: Country | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (country: Country) => void;
  loading?: boolean;
}

export function JoinCountryModal({
  country,
  isOpen,
  onClose,
  onConfirm,
  loading = false,
}: JoinCountryModalProps) {
  if (!country) return null;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <div className="w-[72px] h-[72px] mb-3">
          <Flag code={country.code} big className="w-full h-full" />
        </div>
        <div className="text-[20px] font-extrabold text-[var(--text)] mb-1.5">
          Join {country.name}?
        </div>
        <div className="text-[13.5px] text-[var(--muted)] leading-relaxed mb-5 font-semibold px-2">
          You can join <b className="text-[var(--text)] font-extrabold">one</b> country and it{" "}
          <b className="text-[var(--text)] font-extrabold">cannot be changed later</b>. Your tasks and referrals will earn guild points for it.
        </div>

        <div className="w-full space-y-2.5">
          <Button
            onClick={() => onConfirm(country)}
            loading={loading}
            className="w-full"
          >
            Join Country
          </Button>
          <Button
            variant="dark"
            onClick={onClose}
            disabled={loading}
            className="w-full"
          >
            Cancel
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}

