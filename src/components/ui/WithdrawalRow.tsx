import React from "react";
import { Withdrawal } from "@/types";
import { fmtDate, fmtU } from "@/lib/utils";
import { TrustWalletLogo } from "./TrustWalletLogo";
import { Chip } from "./Chip";

const WS: Record<string, [string, "ok" | "warn" | "bad" | "mute"]> = {
  pending: ["Pending", "warn"],
  processing: ["Processing", "warn"],
  completed: ["Completed", "ok"],
  rejected: ["Rejected", "bad"],
  cancelled: ["Cancelled", "mute"],
};

export function WithdrawalRow({ withdrawal }: { withdrawal: Withdrawal }) {
  const [lbl, variant] = WS[withdrawal.status] || [withdrawal.status, "mute"];

  return (
    <div className="flex items-center gap-3 p-3.5 mb-2.5 rounded-[15px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[#51201B] shadow-[0_2px_10px_rgba(0,0,0,0.25)]">
      <div className="w-[38px] h-[38px] flex-shrink-0">
        <TrustWalletLogo className="w-full h-full" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-extrabold text-[var(--text)]">
          {fmtU(withdrawal.amount_usdt)} USDT
        </div>
        <div className="text-[12px] text-[var(--muted)] font-semibold mt-0.5">
          Trust Wallet • BEP20{withdrawal.note ? ` • ${withdrawal.note}` : ""}
        </div>
      </div>

      <div className="text-right flex-shrink-0">
        <Chip variant={variant}>{lbl}</Chip>
        <div className="text-[11px] text-[var(--muted)] font-semibold mt-1">
          {fmtDate(withdrawal.created_at)}
        </div>
        {withdrawal.tx_hash && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              const raw = withdrawal.tx_hash!.trim();
              const url = raw.startsWith("http") ? raw : `https://bscscan.com/tx/${raw}`;
              if (typeof window !== "undefined" && (window as any).Telegram?.WebApp?.openLink) {
                (window as any).Telegram.WebApp.openLink(url);
              } else {
                window.open(url, "_blank", "noopener,noreferrer");
              }
            }}
            className="text-[var(--g)] font-extrabold text-[12px] block mt-1 hover:underline cursor-pointer"
            title="View Transaction on Blockchain Explorer"
          >
            View TX ›
          </button>
        )}
      </div>
    </div>
  );
}

