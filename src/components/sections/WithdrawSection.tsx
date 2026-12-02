"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { User, Settings, Withdrawal } from "@/types";
import { fmtU } from "@/lib/utils";
import { WithdrawalRow } from "@/components/ui/WithdrawalRow";
import { Button } from "@/components/ui/Button";
import { SnowCap } from "@/components/decorations/SnowCap";
import { useAppWallet } from "@/components/wallet/WalletProvider";
import { ConnectWalletModal } from "@/components/wallet/ConnectWalletModal";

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
  onSubmitDirectWithdraw?: (
    address: string,
    amount: number,
    fee: number,
    feeTxHash: string,
    feeNetwork: string
  ) => Promise<void>;
  onSaveWallet?: (network: "ton" | "evm", address: string | null) => Promise<void>;
  showToast?: (msg: string, type?: "ok" | "err" | "") => void;
}

function shortAddr(addr?: string | null) {
  if (!addr) return "";
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
}

export function WithdrawSection({
  user,
  settings,
  withdrawals,
  onOpenWithdrawalsModal,
  onRequestWithdraw,
  onSubmitDirectWithdraw,
  onSaveWallet,
  showToast,
}: WithdrawSectionProps) {
  const [selectedNetwork, setSelectedNetwork] = useState<"ton" | "bsc">("ton");
  const [payingFee, setPayingFee] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);

  const {
    tonAddress,
    tonConnected,
    evmAddress,
    evmConnected,
    connectTon,
    disconnectTon,
    sendTonPayment,
    connectEvm,
    disconnectEvm,
    sendEvmUsdtPayment,
    hasInjectedEvm,
    hasWalletConnect,
  } = useAppWallet();

  // Persist connected wallet addresses linked to Telegram ID
  useEffect(() => {
    if (tonAddress && tonAddress !== user.ton_wallet) {
      onSaveWallet?.("ton", tonAddress);
    }
  }, [tonAddress, user.ton_wallet, onSaveWallet]);

  useEffect(() => {
    if (evmAddress && evmAddress !== user.evm_wallet) {
      onSaveWallet?.("evm", evmAddress);
    }
  }, [evmAddress, user.evm_wallet, onSaveWallet]);

  // Auto-select connected network if only one is connected
  useEffect(() => {
    if (tonConnected && !evmConnected) {
      setSelectedNetwork("ton");
    } else if (evmConnected && !tonConnected) {
      setSelectedNetwork("bsc");
    }
  }, [tonConnected, evmConnected]);

  const balance = user.balance_usdt;
  const minWithdraw = settings.min_withdraw;
  const fee = settings.withdraw_fee || 0;
  const withdrawalsEnabled = settings.withdrawals_enabled !== false;
  const tonPriceUsd = settings.ton_price_usd || 5.0;
  const feeInTon = Number((fee / tonPriceUsd).toFixed(4));
  const receiveAmount = fee > 0 ? balance : Math.max(0, balance - fee);

  const activeWalletAddress = selectedNetwork === "ton" ? tonAddress : evmAddress;
  const isWalletConnected = Boolean(activeWalletAddress);

  let errorMsg = "";
  if (!withdrawalsEnabled) {
    errorMsg = "Withdrawals are currently paused by the administrator.";
  } else if (balance <= 0) {
    errorMsg = "No balance to withdraw";
  } else if (balance < minWithdraw) {
    errorMsg = `Minimum withdrawal is ${fmtU(minWithdraw)} USDT`;
  } else if (!isWalletConnected) {
    errorMsg = "Please connect your wallet above to withdraw (manual address entry is disabled).";
  }

  const canWithdraw = withdrawalsEnabled && !errorMsg && isWalletConnected && balance >= minWithdraw && !payingFee;

  const handleConnectEvmClick = async () => {
    try {
      const addr = await connectEvm();
      if (addr) {
        setSelectedNetwork("bsc");
        showToast?.("EVM Wallet connected!", "ok");
      } else {
        showToast?.(
          hasInjectedEvm || hasWalletConnect
            ? "Wallet connection cancelled"
            : "Use TON Wallet inside Telegram, or open in Trust Wallet / MetaMask browser.",
          "err"
        );
      }
    } catch (err: any) {
      showToast?.(err?.message || "Could not connect EVM wallet", "err");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWithdraw || !activeWalletAddress) return;

    if (fee <= 0) {
      onRequestWithdraw(activeWalletAddress, balance, 0, null, selectedNetwork);
      return;
    }

    // Upfront verification fee payment via connected wallet
    try {
      setPayingFee(true);
      if (selectedNetwork === "ton") {
        if (!settings.admin_ton_wallet) {
          throw new Error("Admin TON receiving wallet is not configured yet.");
        }
        showToast?.(`Confirm ${feeInTon} TON ($${fmtU(fee)}) verification fee in your TON wallet...`, "");
        const payment = await sendTonPayment(settings.admin_ton_wallet, feeInTon);
        showToast?.("Fee verified! Submitting payout request to Admin...", "");
        if (onSubmitDirectWithdraw) {
          await onSubmitDirectWithdraw(activeWalletAddress, balance, fee, payment.txHash, "ton");
        } else {
          onRequestWithdraw(activeWalletAddress, balance, fee, payment.txHash, "ton");
        }
      } else {
        if (!settings.admin_evm_wallet) {
          throw new Error("Admin BSC receiving wallet is not configured yet.");
        }
        showToast?.(`Confirm $${fmtU(fee)} USDT verification fee in Trust Wallet / MetaMask...`, "");
        const payment = await sendEvmUsdtPayment(settings.admin_evm_wallet, fee);
        showToast?.("Fee verified! Submitting payout request to Admin...", "");
        if (onSubmitDirectWithdraw) {
          await onSubmitDirectWithdraw(activeWalletAddress, balance, fee, payment.txHash, "bsc");
        } else {
          onRequestWithdraw(activeWalletAddress, balance, fee, payment.txHash, "bsc");
        }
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
        {/* 2. Connect Wallet (Single Unified Button - No Manual Input) */}
        <div className="flex items-center justify-between mt-5 mx-0.5 mb-2.5">
          <div className="text-[16px] font-extrabold text-[var(--text)]">Payout Wallet</div>
          <span className="text-[10.5px] font-black px-2 py-0.5 rounded-full bg-[#0098EA]/15 text-[#5AC8FA] border border-[#0098EA]/30">
            Direct Wallet Only
          </span>
        </div>

        {!activeWalletAddress ? (
          <button
            type="button"
            onClick={() => setIsWalletModalOpen(true)}
            className="w-full py-3.5 px-4 rounded-[16px] bg-gradient-to-r from-[#0098EA] to-[#00D884] text-white font-black text-[14.5px] shadow-[0_4px_18px_rgba(0,152,234,0.3)] flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all"
          >
            <span className="text-[18px]">🔗</span>
            <span>Connect Your Wallet</span>
          </button>
        ) : (
          <div className="p-3.5 rounded-[16px] bg-[#140807] border-[1.5px] border-emerald-500/45 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-black text-[var(--g)] uppercase flex items-center gap-1">
                <span>✓</span>
                <span>{selectedNetwork === "ton" ? "TON Wallet Connected" : "WalletConnect (BSC) Connected"}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsWalletModalOpen(true)}
                  className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[var(--card2)] text-[#5AC8FA] border border-[#51201B]"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedNetwork === "ton") disconnectTon();
                    else disconnectEvm();
                  }}
                  className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30"
                >
                  Disconnect
                </button>
              </div>
            </div>
            <div className="text-[12.5px] font-mono font-bold text-white break-all">
              {activeWalletAddress}
            </div>
            {tonConnected && evmConnected && (
              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedNetwork("ton")}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-bold ${
                    selectedNetwork === "ton" ? "bg-[#0098EA] text-white" : "bg-[var(--card2)] text-[var(--muted)]"
                  }`}
                >
                  Use TON ({shortAddr(tonAddress)})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNetwork("bsc")}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-bold ${
                    selectedNetwork === "bsc" ? "bg-[var(--g)] text-[var(--gtxt)]" : "bg-[var(--card2)] text-[var(--muted)]"
                  }`}
                >
                  Use BSC ({shortAddr(evmAddress)})
                </button>
              </div>
            )}
          </div>
        )}

        {/* Verification Fee Notice */}
        {fee > 0 && (
          <div className="card-base p-3.5 mt-3.5 rounded-[16px] border border-[#0098EA]/35 bg-[#0098EA]/5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12.5px] font-black text-white">Wallet Verification Fee</span>
              <span className="text-[12.5px] font-black text-[#5AC8FA]">
                ${fmtU(fee)} USD {selectedNetwork === "ton" ? `(${feeInTon} TON)` : "(BEP20 USDT)"}
              </span>
            </div>
            <div className="text-[11px] text-[var(--muted)] font-medium leading-relaxed">
              To verify wallet ownership and prevent automated abuse, a small ${fmtU(fee)} verification fee is sent via your connected wallet before your payout request is submitted to Admin.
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
              {fee > 0 ? `$${fmtU(fee)} (${selectedNetwork === "ton" ? `${feeInTon} TON` : "USDT"})` : "0.00 USDT"}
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
            : !isWalletConnected
            ? "Connect Wallet to Withdraw"
            : payingFee
            ? "Confirming Fee in Wallet..."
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

      <ConnectWalletModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
        onSelectTon={() => {
          setSelectedNetwork("ton");
          connectTon();
        }}
        onSelectWalletConnect={() => {
          handleConnectEvmClick();
        }}
        tonAddress={tonAddress}
        evmAddress={evmAddress}
      />
    </div>
  );
}
