import React from "react";
import { Transaction } from "@/types";
import { fmtDate, fmtU } from "@/lib/utils";

const txMeta: Record<string, [string, number]> = {
  task_reward: ["Task Reward", 0],
  checkin_reward: ["Daily Check-in", 0],
  referral_reward: ["Referral Reward", 0],
  admin_adjustment: ["Adjustment", 0],
  withdrawal_debit: ["Withdrawal", 1],
  withdrawal_refund: ["Withdrawal Refund", 0],
};

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  let title = transaction.description;
  if (!title || title.trim() === "Task Reward") {
    if (transaction.type === "task_reward") {
      const amt = Math.abs(Number(transaction.amount_usdt) || 0);
      if (amt === 2.0) title = "Welcome Registration Bonus";
      else if (amt === 0.1) title = "Watch Short Ads";
      else if (amt === 0.2) title = "Watch Video Ads";
      else title = "Task Reward";
    } else {
      const [fallbackLabel] = txMeta[transaction.type] || [transaction.type, 0];
      title = fallbackLabel;
    }
  }
  const amt = Number(transaction.amount_usdt) || 0;
  const isNeg = amt < 0;

  return (
    <div className="flex items-center gap-3 py-3 px-0.5 border-b border-[var(--line2)] last:border-b-0">
      <div
        className={`w-10 h-10 rounded-[13px] flex items-center justify-center flex-shrink-0 ${
          isNeg ? "bg-[rgba(255,77,85,0.15)] border border-[#71302A]" : "bg-[rgba(0,216,132,0.15)] border border-[#063B2A]"
        }`}
      >
        <svg
          className={`w-[19px] h-[19px] fill-none stroke-[2.3] ${
            isNeg ? "stroke-[var(--danger)]" : "stroke-[var(--g)]"
          }`}
          viewBox="0 0 24 24"
        >
          {isNeg ? (
            <>
              <line x1="12" y1="19" x2="12" y2="5" />
              <polyline points="5 12 12 5 19 12" />
            </>
          ) : (
            <>
              <line x1="12" y1="5" x2="12" y2="19" />
              <polyline points="19 12 12 19 5 12" />
            </>
          )}
        </svg>
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-extrabold text-[var(--text)] truncate">{title}</div>
        <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
          {fmtDate(transaction.created_at)}
        </div>
      </div>

      <div
        className={`text-right flex-shrink-0 text-[14px] font-extrabold ${
          isNeg ? "text-[var(--danger)]" : "text-[var(--g)]"
        }`}
      >
        {isNeg ? "-" : "+"}
        {fmtU(Math.abs(amt))} USDT
      </div>
    </div>
  );
}

