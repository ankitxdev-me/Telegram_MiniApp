"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Button } from "@/components/ui/Button";
import { fmtU } from "@/lib/utils";

interface WithdrawConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  amount: number;
  fee: number;
  receiveAmount: number;
  walletAddress: string;
  loading?: boolean;
}

export function WithdrawConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  amount,
  fee,
  receiveAmount,
  walletAddress,
  loading = false,
}: WithdrawConfirmModalProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col">
        <div className="text-[20px] font-extrabold text-center text-[var(--text)] mb-1">
          Confirm Withdrawal
        </div>
        <div className="text-[13.5px] text-[var(--muted)] text-center font-semibold mb-4">
          Verified Connected Wallet Payout
        </div>

        <div className="space-y-0 text-[13.5px] font-semibold text-[var(--muted)] mb-5">
          <div className="flex justify-between items-center py-2.5 border-b border-dashed border-[var(--line)]">
            <span>Amount</span>
            <b className="text-[var(--text)] font-extrabold">{fmtU(amount)} USDT</b>
          </div>
          <div className="flex justify-between items-center py-2.5 border-b border-dashed border-[var(--line)]">
            <span>Network fee</span>
            <b className="text-[var(--text)] font-extrabold">{fmtU(fee)} USDT</b>
          </div>
          <div className="flex justify-between items-center py-2.5 border-b border-dashed border-[var(--line)]">
            <span>You receive</span>
            <b className="text-[var(--g)] font-extrabold">{fmtU(receiveAmount)} USDT</b>
          </div>
          <div className="flex justify-between items-center py-2.5">
            <span>To address</span>
            <b className="text-[var(--text)] font-extrabold text-right break-all max-w-[65%] font-mono text-xs">
              {walletAddress}
            </b>
          </div>
        </div>

        <div className="space-y-2.5">
          <Button onClick={onConfirm} loading={loading} className="w-full">
            Confirm & Withdraw
          </Button>
          <Button variant="dark" onClick={onClose} disabled={loading} className="w-full">
            Back
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}

