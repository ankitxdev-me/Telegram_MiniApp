"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { Transaction } from "@/types";
import { TransactionRow } from "@/components/ui/TransactionRow";

interface TransactionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
}

export function TransactionsModal({ isOpen, onClose, transactions }: TransactionsModalProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col">
        <div className="text-[20px] font-extrabold text-center text-[var(--text)] mb-3">
          Transactions
        </div>

        <div className="max-h-[60vh] overflow-y-auto space-y-1 pr-1">
          {transactions.length ? (
            transactions.map((tx, idx) => <TransactionRow key={tx.id || idx} transaction={tx} />)
          ) : (
            <div className="text-center py-8 text-[var(--muted)] text-[13px] font-semibold">
              No transactions yet
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

