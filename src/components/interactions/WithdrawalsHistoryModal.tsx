"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Withdrawal } from "@/types";
import { WithdrawalRow } from "@/components/ui/WithdrawalRow";

interface WithdrawalsHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  withdrawals: Withdrawal[];
}

export function WithdrawalsHistoryModal({
  isOpen,
  onClose,
  withdrawals,
}: WithdrawalsHistoryModalProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col">
        <div className="text-[20px] font-extrabold text-center text-[var(--text)] mb-3">
          Withdrawals
        </div>

        <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
          {withdrawals.length ? (
            withdrawals.map((w, idx) => <WithdrawalRow key={w.id || idx} withdrawal={w} />)
          ) : (
            <div className="text-center py-8 text-[var(--muted)] text-[13px] font-semibold">
              No withdrawals yet
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

