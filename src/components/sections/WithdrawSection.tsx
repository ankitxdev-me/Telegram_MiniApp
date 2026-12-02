"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { User, Settings, Withdrawal } from "@/types";
import { fmtU, isBep20 } from "@/lib/utils";
import { TrustWalletLogo } from "@/components/ui/TrustWalletLogo";
import { WithdrawalRow } from "@/components/ui/WithdrawalRow";
import { Button } from "@/components/ui/Button";
import { SnowCap } from "@/components/decorations/SnowCap";
import { useAppWallet } from "@/components/wallet/WalletProvider";

interface WithdrawSectionProps {
  user: User;
  settings: Settings;
  withdrawals: Withdrawal[];
  onOpenWithdrawalsModal: () => void;
  onRequestWithdraw: (
    address: string,
    amount: number,
    fee: number,
    feeTxHash?: string | null,
    feeNetwork?: string | null
  ) => void;
  showToast?: (msg: string, type?: "ok" | "err" | "") => void;
}

export function WithdrawSection({
  user,
  settings,
  withdrawals,
  onOpenWithdrawalsModal,
  onRequestWithdraw,
  showToast,
}: WithdrawSectionProps) {
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [feeNetwork, setFeeNetwork] = useState<"ton" | "bsc">("ton");
  const [payingFee, setPayingFee] = useState(false);

  const {
    tonAddress,
    tonConnected,
    evmAddress,
    connectTon,
    sendTonPayment,
    connectEvm,
    sendEvmUsdtPayment,
  } = useAppWallet();

  useEffect(() => {
    if (evmAddress && !walletAddress) {
      setWalletAddress(evmAddress);
    }
  }, [evmAddress, walletAddress]);

  const balance = user.balance_usdt;
  const minWithdraw = settings.min_withdraw;
  const fee = settings.withdraw_fee || 0;
  const withdrawalsEnabled = settings.withdrawals_enabled !== false;
  const tonPriceUsd = settings.ton_price_usd || 5.0;
  const feeInTon = Number((fee / tonPriceUsd).toFixed(4));
  const receiveAmount = fee > 0 ? balance : Math.max(0, balance - fee);

  const trimmedAddr = walletAddress.trim();
  const isValidAddress = isBep20(trimmedAddr);

  let errorMsg = "";
  if (!withdrawalsEnabled) {
    errorMsg = "Withdrawals are currently paused by the administrator.";
  } else if (balance <= 0) {
    errorMsg = "No balance to withdraw";
  } else if (balance < minWithdraw) {
    errorMsg = `Minimum withdrawal is ${fmtU(minWithdraw)} USDT`;
  } else if (trimmedAddr && !isValidAddress) {
    errorMsg = "Invalid BEP20 Trust Wallet address (must be 0x... 42 characters)";
  }

  const canWithdraw = withdrawalsEnabled && !errorMsg && isValidAddress && balance >= minWithdraw && !payingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWithdraw) return;

    if (fee <= 0) {
      onRequestWithdraw(trimmedAddr, balance, 0, null, null);
      return;
    }

    // Upfront verification fee payment via connected wallet
    try {
      setPayingFee(true);
      if (feeNetwork === "ton") {
        if (!settings.admin_ton_wallet) {
          throw new Error("Admin TON receiving wallet is not configured yet.");
        }
        if (!tonConnected || !tonAddress) {
          await connectTon();
          setPayingFee(false);
          return;
        }
        showToast?.(`Confirm ${feeInTon} TON ($${fmtU(fee)}) fee in TON wallet...`, "");
        const payment = await sendTonPayment(settings.admin_ton_wallet, feeInTon);
        onRequestWithdraw(trimmedAddr, balance, fee, payment.txHash, "ton");
      } else {
        if (!settings.admin_evm_wallet) {
          throw new Error("Admin BSC receiving wallet is not configured yet.");
        }
        showToast?.(`Confirm $${fmtU(fee)} USDT fee in Trust Wallet / MetaMask...`, "");
        const payment = await sendEvmUsdtPayment(settings.admin_evm_wallet, fee);
        onRequestWithdraw(trimmedAddr, balance, fee, payment.txHash, "bsc");
      }
    } catch (err: any) {
      showToast?.(err?.message || "Fee payment cancelled or failed", "err");
    } finally {
      setPayingFee(false);
    }
  };

  return (
    <div className="px-4 py-1 pb-6">
      {/* Admin Paused Banner */}
      {!withdrawalsEnabled && (
        <div className="mt-2 mb-3 p-3.5 rounded-[16px] bg-amber-500/15 border border-amber-500/40 flex items-center gap-3 animate-fadeUp">
          <span className="text-[22px]">⏸️</span>
          <div>
            <div className="text-[13.5px] font-black text-amber-300">Withdrawals Temporarily Paused</div>
            <div className="text-[11.5px] text-amber-200/80 font-medium">
              Payouts are currently paused by admin. Your balance is safe and will be available once resumed.
            </div>
          </div>
        </div>
      )}

      {/* 1. Available Balance */}
      <div className="card-base flex items-center gap-4 p-4.5 mt-2 rounded-[18px] animate-fadeUp relative overflow-hidden border border-[#51201B]">
        <SnowCap variant="compact" />
        <Image
          src="/assets/usdt_coin.png"
          alt="USDT"
          width={88}
          height={88}
          className="w-[82px] h-[82px] object-contain animate-floaty filter drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)] relative z-10 flex-shrink-0"
        />
        <div className="relative z-10 flex-1 min-w-0">
          <div className="text-[12px] text-[var(--muted)] font-extrabold uppercase tracking-wide">Available Balance</div>
          <div className="text-[30px] font-black text-[var(--text)] mt-0.5 tracking-tight flex items-baseline gap-1">
            <span>{fmtU(balance)}</span>
            <small className="text-[15px] text-[var(--g)] font-extrabold">USDT</small>
          </div>
          <div className="text-[12.5px] text-[var(--muted)] font-bold mt-0.5">
            ≈ ${fmtU(balance)} USD
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {/* 2. Network Selection */}
        <div className="text-[16px] font-extrabold text-[var(--text)] mt-5 mx-0.5 mb-2.5">Payout Network</div>
        <div className="flex items-center gap-3 p-3 px-3.5 border-[1.5px] border-[var(--g)] rounded-[16px] bg-[rgba(25,230,140,0.06)]">
          <TrustWalletLogo className="w-[42px] h-[42px]" />
          <div className="flex-1">
            <div className="text-[15px] font-extrabold text-[var(--text)] flex items-center gap-2">
              BSC
              <em className="not-italic text-[11px] font-extrabold text-[var(--g)] bg-[rgba(25,230,140,0.14)] py-0.5 px-2 rounded-[7px]">
                BEP20 (Trust Wallet)
              </em>
            </div>
          </div>
          <div className="w-6 h-6 rounded-full bg-[var(--g)] flex items-center justify-center flex-shrink-0">
            <svg className="w-3.5 h-3.5 stroke-[var(--gtxt)] fill-none stroke-[3.4]" viewBox="0 0 24 24">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </div>

        {/* 3. Wallet Address */}
        <div className="flex items-center justify-between mt-5 mx-0.5 mb-2.5">
          <div className="text-[16px] font-extrabold text-[var(--text)]">Payout Wallet Address</div>
          {!evmAddress && (
            <button
              type="button"
              onClick={async () => {
                const addr = await connectEvm();
                if (addr) setWalletAddress(addr);
                else showToast?.("Enter your 0x... BEP20 address below or open in Trust Wallet browser.", "");
              }}
              className="text-[11.5px] font-bold text-[var(--g)] hover:underline"
            >
              Auto-fill Wallet
            </button>
          )}
        </div>
        <div
          className={`flex items-center gap-2 bg-[var(--card2)] border-[1.5px] rounded-[14px] px-3.5 h-[52px] transition-all ${
            trimmedAddr && !isValidAddress
              ? "border-[var(--danger)] shadow-[0_0_0_3px_rgba(255,90,95,0.14)]"
              : "border-[var(--line)] focus-within:border-[var(--g)] focus-within:shadow-[0_0_0_3px_rgba(25,230,140,0.14)]"
          }`}
        >
          <input
            id="w-addr"
            type="text"
            value={walletAddress}
            onChange={(e) => setWalletAddress(e.target.value)}
            placeholder="Trust Wallet address (0x…)"
            maxLength={42}
            spellCheck={false}
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-[var(--text)] text-[14px] font-bold placeholder:text-[var(--muted2)] font-mono"
          />
        </div>

        {/* 3.5 Verification Fee Payment Method (when fee > 0) */}
        {fee > 0 && (
          <div className="card-base p-3.5 mt-3.5 rounded-[16px] border border-[#0098EA]/35 bg-[#0098EA]/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12.5px] font-black text-white">Pay Verification Fee via Wallet</span>
              <span className="text-[12px] font-black text-[#5AC8FA]">${fmtU(fee)} USD</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFeeNetwork("ton")}
                className={`py-2 px-3 rounded-[11px] text-[12px] font-extrabold border transition-all ${
                  feeNetwork === "ton"
                    ? "bg-[#0098EA] text-white border-[#0098EA]"
                    : "bg-[var(--card2)] text-[var(--muted)] border-[#51201B]"
                }`}
              >
                TON ({feeInTon} TON)
              </button>
              <button
                type="button"
                onClick={() => setFeeNetwork("bsc")}
                className={`py-2 px-3 rounded-[11px] text-[12px] font-extrabold border transition-all ${
                  feeNetwork === "bsc"
                    ? "bg-[var(--g)] text-[var(--gtxt)] border-[var(--g)]"
                    : "bg-[var(--card2)] text-[var(--muted)] border-[#51201B]"
                }`}
              >
                BSC (${fmtU(fee)} USDT)
              </button>
            </div>
            <div className="text-[11px] text-[var(--muted)] font-medium mt-2">
              {feeNetwork === "ton"
                ? tonConnected
                  ? `TON Wallet connected (${tonAddress?.slice(0, 6)}...${tonAddress?.slice(-4)}). Tap below to pay fee & submit.`
                  : "Tap below to connect TON Wallet, pay the fee, and submit your withdrawal."
                : "Pay BEP20 USDT fee via Trust Wallet / MetaMask and submit your withdrawal."}
            </div>
          </div>
        )}

        {/* 4. Preview Breakdown Card */}
        <div className="card-base p-3 px-4 mt-3.5 text-[13.5px] font-semibold text-[var(--muted)] space-y-1.5">
          <div className="flex justify-between items-center py-1">
            <span>Minimum</span>
            <b className="text-[var(--text)] font-extrabold">{fmtU(minWithdraw)} USDT</b>
          </div>
          <div className="flex justify-between items-center py-1">
            <span>Verification Fee</span>
            <b className="text-[var(--text)] font-extrabold">
              {fee > 0 ? `$${fmtU(fee)} (${feeInTon} TON)` : "0.00 USDT"}
            </b>
          </div>
          <div className="flex justify-between items-center pt-2.5 mt-1.5 border-t border-dashed border-[var(--line)]">
            <span>You Receive</span>
            <b className="text-[var(--g)] font-extrabold">{fmtU(receiveAmount)} USDT</b>
          </div>
        </div>

        {/* Error text */}
        <div className="text-[12px] text-[var(--danger)] font-bold mt-2 mx-0.5 min-h-[16px]">
          {errorMsg}
        </div>

        {/* Main Withdraw Action Button */}
        <Button
          id="w-btn"
          type="submit"
          disabled={!canWithdraw}
          className="mt-1 w-full"
        >
          {!withdrawalsEnabled
            ? "Withdrawals Paused"
            : payingFee
            ? "Waiting for Fee Payment..."
            : fee > 0 && balance >= minWithdraw
            ? `Pay $${fmtU(fee)} Fee & Withdraw ${fmtU(balance)} USDT`
            : balance > 0
            ? `Withdraw ${fmtU(balance)} USDT`
            : "Withdraw"}
        </Button>
      </form>

      {/* 5. Recent Withdrawals */}
      <div className="flex items-center justify-between mt-5.5 mx-0.5 mb-2.5">
        <div className="text-[17px] font-extrabold text-[var(--text)]">Recent Withdrawals</div>
        <button
          onClick={onOpenWithdrawalsModal}
          className="text-[13px] font-bold text-[var(--g)] hover:underline"
        >
          View All ›
        </button>
      </div>

      <div>
        {withdrawals.length ? (
          withdrawals.slice(0, 3).map((w, idx) => (
            <WithdrawalRow key={w.id || idx} withdrawal={w} />
          ))
        ) : (
          <div className="card-base p-5 text-center text-[var(--muted)] text-[13px] font-semibold">
            <b>No withdrawals yet</b>
          </div>
        )}
      </div>
    </div>
  );
}
