"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { User, Settings, Withdrawal } from "@/types";
import { fmtU } from "@/lib/utils";
import { WithdrawalRow } from "@/components/ui/WithdrawalRow";
import { Button } from "@/components/ui/Button";
import { SnowCap } from "@/components/decorations/SnowCap";
import { useAppWallet, EVM_CHAIN_CONFIG, EvmChainKey } from "@/components/wallet/WalletProvider";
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

interface LivePrices {
  ton: number;
  bnb: number;
  eth: number;
  pol: number;
}

function shortAddr(addr?: string | null) {
  if (!addr) return "";
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
}

function formatCrypto(val: number): string {
  if (!val || isNaN(val)) return "0";
  if (val >= 1) return val.toFixed(4);
  if (val >= 0.01) return val.toFixed(5);
  return val.toFixed(6);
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
  const [selectedNetwork, setSelectedNetwork] = useState<"ton" | "evm">("ton");
  const [payingFee, setPayingFee] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [pendingFeeReceipt, setPendingFeeReceipt] = useState<{
    wallet: string;
    amount: number;
    fee: number;
    feeTxHash: string;
    feeNetwork: string;
  } | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [submittedAmount, setSubmittedAmount] = useState<number | null>(null);
  const [livePrices, setLivePrices] = useState<LivePrices>({
    ton: settings.ton_price_usd || 5.0,
    bnb: 600.0,
    eth: 3200.0,
    pol: 0.45,
  });

  const {
    tonAddress,
    tonConnected,
    evmAddress,
    evmConnected,
    evmChain,
    setEvmChain,
    connectTelegramWallet,
    disconnectTon,
    sendTonPayment,
    connectEvm,
    disconnectEvm,
    sendEvmNativePayment,
    wcUri,
  } = useAppWallet();

  // Restore any unsubmitted paid fee receipt from localStorage so user never pays twice
  useEffect(() => {
    try {
      const raw = localStorage.getItem("cw_pending_wd_fee");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.feeTxHash && parsed?.wallet) {
          setPendingFeeReceipt(parsed);
        }
      }
    } catch { }
  }, []);

  // Fetch latest live token prices (TON, BNB, ETH, POL)
  useEffect(() => {
    let active = true;
    fetch("/api/prices")
      .then((r) => r.json())
      .then((res) => {
        if (active && res.ok && res.prices) {
          const manualTon = settings.ton_price_usd && settings.ton_price_usd !== 5.0 ? settings.ton_price_usd : 0;
          setLivePrices({
            ton: manualTon || Number(res.prices.ton) || settings.ton_price_usd || 5.0,
            bnb: Number(res.prices.bnb) || 600.0,
            eth: Number(res.prices.eth) || 3200.0,
            pol: Number(res.prices.pol) || 0.45,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [settings.ton_price_usd]);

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
      setSelectedNetwork("evm");
    }
  }, [tonConnected, evmConnected]);

  const balance = user.balance_usdt;
  const minWithdraw = settings.min_withdraw;
  const isAdmin = Boolean(user.is_admin);
  const campaignPoints = Number(user.campaign_points || 0);
  const hasEarlyAccess =
    Boolean(settings.campaign_withdrawals_enabled) &&
    (isAdmin || campaignPoints >= 100);
  const withdrawalsEnabled = settings.withdrawals_enabled !== false || hasEarlyAccess;

  // Fixed TON fee (in TON) vs USD fee for EVM (BNB / ETH / Polygon)
  const evmFeeUsd = settings.withdraw_fee || 0;
  const fixedTonFee = settings.ton_withdraw_fee !== undefined ? Number(settings.ton_withdraw_fee) : 2;
  const activeSymbol =
    selectedNetwork === "ton"
      ? "TON"
      : EVM_CHAIN_CONFIG[evmChain]?.symbol || "BNB";

  const activeTokenPriceUsd =
    selectedNetwork === "ton"
      ? livePrices.ton
      : evmChain === "eth"
      ? livePrices.eth
      : evmChain === "polygon"
      ? livePrices.pol
      : livePrices.bnb;

  const activeFeeInToken =
    selectedNetwork === "ton"
      ? fixedTonFee > 0
        ? Number(fixedTonFee.toFixed(6))
        : 0
      : evmFeeUsd > 0 && activeTokenPriceUsd > 0
      ? Number((evmFeeUsd / activeTokenPriceUsd).toFixed(6))
      : 0;

  const activeFeeUsd =
    selectedNetwork === "ton"
      ? fixedTonFee > 0
        ? Number((fixedTonFee * activeTokenPriceUsd).toFixed(2))
        : 0
      : evmFeeUsd;

  const receiveAmount = activeFeeUsd > 0 ? balance : Math.max(0, balance - activeFeeUsd);
  const activeWalletAddress = selectedNetwork === "ton" ? tonAddress : evmAddress;
  const isWalletConnected = Boolean(activeWalletAddress);

  let errorMsg = "";
  if (!withdrawalsEnabled) {
    errorMsg = settings.withdraw_paused_message || "";
  } else if (submittedNotice) {
    errorMsg = "";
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
        setSelectedNetwork("evm");
        showToast?.("WalletConnect connected!", "ok");
      } else {
        showToast?.("Wallet connection cancelled", "err");
      }
    } catch (err: any) {
      showToast?.(err?.message || "Could not connect EVM wallet", "err");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWithdraw || !activeWalletAddress) return;

    const feeNetworkLabel = selectedNetwork === "ton" ? "ton" : evmChain;

    if (activeFeeUsd <= 0) {
      onRequestWithdraw(activeWalletAddress, balance, 0, null, feeNetworkLabel);
      return;
    }

    try {
      setPayingFee(true);
      let txHash = "";
      let paidWallet = activeWalletAddress;

      if (selectedNetwork === "ton") {
        if (!settings.admin_ton_wallet) {
          throw new Error("Admin TON receiving wallet is not configured yet.");
        }
        showToast?.(`Confirm ${formatCrypto(activeFeeInToken)} TON ($${fmtU(activeFeeUsd)}) fee in TON wallet...`, "");
        const payment = await sendTonPayment(settings.admin_ton_wallet, activeFeeInToken);
        txHash = payment.txHash;
        paidWallet = payment.address || activeWalletAddress;
      } else {
        if (!settings.admin_evm_wallet) {
          throw new Error("Admin EVM receiving wallet is not configured yet.");
        }
        showToast?.(`Confirm ${formatCrypto(activeFeeInToken)} ${activeSymbol} ($${fmtU(activeFeeUsd)}) in your wallet...`, "");
        const payment = await sendEvmNativePayment(settings.admin_evm_wallet, activeFeeInToken, evmChain);
        txHash = payment.txHash;
        paidWallet = payment.address || activeWalletAddress;
      }

      const receipt = {
        wallet: paidWallet,
        amount: balance,
        fee: activeFeeUsd,
        feeTxHash: txHash,
        feeNetwork: feeNetworkLabel,
      };
      try {
        localStorage.setItem("cw_pending_wd_fee", JSON.stringify(receipt));
      } catch { }
      setPendingFeeReceipt(receipt);

      showToast?.("Fee received! Submitting your withdrawal...", "ok");
      if (onSubmitDirectWithdraw) {
        await onSubmitDirectWithdraw(paidWallet, balance, activeFeeUsd, txHash, feeNetworkLabel);
        try { localStorage.removeItem("cw_pending_wd_fee"); } catch { }
        setPendingFeeReceipt(null);
        setSubmittedAmount(balance);
        setSubmittedNotice(true);
      } else {
        onRequestWithdraw(paidWallet, balance, activeFeeUsd, txHash, feeNetworkLabel);
      }
    } catch (err: any) {
      showToast?.(err?.message || "Fee payment cancelled or failed", "err");
    } finally {
      setPayingFee(false);
    }
  };

  return (
    <div className="px-4 py-1 pb-6">
      {/* Admin Paused Banner (Dynamic from Supabase system_settings) */}
      {!withdrawalsEnabled && (
        <div className="mt-2 mb-3 p-3.5 rounded-[16px] bg-[var(--card2)] border border-amber-500/45 flex items-center gap-3 animate-fadeUp">
          <span className="text-[22px]">⏸️</span>
          <div>
            <div className="text-[13.5px] font-black text-amber-300">Withdrawals Paused</div>
            {settings.withdraw_paused_message && (
              <div className="text-[12px] text-[var(--text)] font-semibold mt-0.5">
                {settings.withdraw_paused_message}
              </div>
            )}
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
        {/* 2. Connect Wallet (Single Unified Button - Matching Theme) */}
        <div className="flex items-center justify-between mt-5 mx-0.5 mb-2.5">
          <div className="text-[16px] font-extrabold text-[var(--text)]">Payout Wallet</div>
          <span className="text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-[rgba(0,216,132,0.12)] text-[var(--g)] border border-[rgba(0,216,132,0.35)]">
            Direct Wallet Only
          </span>
        </div>

        {!activeWalletAddress ? (
          <div className="space-y-2">
            <Button
              type="button"
              variant="dark"
              onClick={() => setIsWalletModalOpen(true)}
              className="w-full py-3.5 px-4 border border-[#71302A] hover:border-[var(--g)] flex items-center justify-center gap-2.5"
            >
              <span className="text-[17px]">🔗</span>
              <span>Connect Your Wallet</span>
            </Button>

            {wcUri && (
              <div className="p-3 rounded-[14px] bg-[#1A0D0C] border border-[#51201B] space-y-2">
                <div className="text-[11px] font-bold text-[var(--muted)] text-center leading-relaxed">
                  Tap below if Trust Wallet / MetaMask didn&apos;t open. Make sure the wallet app is installed (or use <b>Walt TON</b>).
                  <br />
                  <span className="text-[10px] text-[#A6B8AE]">
                    Tip: Tap <b>Copy Link</b> → open Trust Wallet → Settings → WalletConnect → Paste.
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const url = `https://link.trustwallet.com/wc?uri=${encodeURIComponent(wcUri)}`;
                      const tg = (window as any)?.Telegram?.WebApp;
                      if (tg?.openLink) tg.openLink(url);
                      else window.open(url, "_blank");
                    }}
                    className="py-2 px-2 rounded-[10px] bg-[#0500FF]/20 border border-[#3375BB]/60 text-[11px] font-extrabold text-[#70B5FF]"
                  >
                    Trust Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `https://metamask.app.link/wc?uri=${encodeURIComponent(wcUri)}`;
                      const tg = (window as any)?.Telegram?.WebApp;
                      if (tg?.openLink) tg.openLink(url);
                      else window.open(url, "_blank");
                    }}
                    className="py-2 px-2 rounded-[10px] bg-amber-500/15 border border-amber-500/40 text-[11px] font-extrabold text-amber-300"
                  >
                    MetaMask
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(wcUri).catch(() => {});
                      showToast?.("WalletConnect link copied! Paste in wallet.", "ok");
                    }}
                    className="py-2 px-2 rounded-[10px] bg-[var(--card3)] border border-[#71302A] text-[11px] font-extrabold text-[var(--text)]"
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="card-base p-3.5 rounded-[16px] border border-[rgba(0,216,132,0.45)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-black text-[var(--g)] uppercase flex items-center gap-1">
                <span>✓</span>
                <span>
                  {selectedNetwork === "ton"
                    ? "TON Wallet Connected"
                    : `WalletConnect (${EVM_CHAIN_CONFIG[evmChain]?.name})`}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsWalletModalOpen(true)}
                  className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-lg bg-[var(--card2)] text-[var(--g)] border border-[#51201B] hover:border-[var(--g)]"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedNetwork === "ton") disconnectTon();
                    else disconnectEvm();
                  }}
                  className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-lg bg-[var(--card2)] text-[var(--danger)] border border-[#51201B]"
                >
                  Disconnect
                </button>
              </div>
            </div>

            <div className="text-[12.5px] font-mono font-bold text-[var(--text)] break-all">
              {activeWalletAddress}
            </div>

            {tonConnected && evmConnected && (
              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedNetwork("ton")}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${
                    selectedNetwork === "ton"
                      ? "bg-[var(--g)] text-[var(--gtxt)] border-[var(--g)]"
                      : "bg-[var(--card2)] text-[var(--muted)] border-[#51201B]"
                  }`}
                >
                  Use TON ({shortAddr(tonAddress)})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNetwork("evm")}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${
                    selectedNetwork === "evm"
                      ? "bg-[var(--g)] text-[var(--gtxt)] border-[var(--g)]"
                      : "bg-[var(--card2)] text-[var(--muted)] border-[#51201B]"
                  }`}
                >
                  Use EVM ({shortAddr(evmAddress)})
                </button>
              </div>
            )}

            {/* EVM Network Picker (BSC / Ethereum / Polygon) */}
            {selectedNetwork === "evm" && (
              <div className="pt-2 border-t border-[#51201B]">
                <div className="text-[10px] font-bold text-[var(--muted)] uppercase mb-1.5">
                  Select Fee Network
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["bsc", "eth", "polygon"] as EvmChainKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEvmChain(key)}
                      className={`py-1.5 px-2 rounded-[10px] text-[11px] font-extrabold border transition-all ${
                        evmChain === key
                          ? "bg-[var(--g)] text-[var(--gtxt)] border-[var(--g)]"
                          : "bg-[var(--card2)] text-[var(--muted)] border-[#51201B]"
                      }`}
                    >
                      {EVM_CHAIN_CONFIG[key].label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Verification Fee Notice */}
        {withdrawalsEnabled && activeFeeUsd > 0 && (
          <div className="card-base p-3.5 mt-3.5 rounded-[16px] border border-[#51201B]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12.5px] font-black text-[var(--text)]">Wallet Verification Fee</span>
              <span className="text-[12.5px] font-black text-[var(--g)]">
                {selectedNetwork === "ton"
                  ? `${formatCrypto(activeFeeInToken)} TON`
                  : `$${fmtU(activeFeeUsd)} ≈ ${formatCrypto(activeFeeInToken)} ${activeSymbol}`}
              </span>
            </div>
            <div className="text-[11px] text-[var(--muted)] font-medium leading-relaxed">
              {selectedNetwork === "ton"
                ? "Fixed TON network fee sent via your connected Walt (TON) wallet before your payout is submitted."
                : `Live rate: 1 ${activeSymbol} = $${activeTokenPriceUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} USD. Fee is sent via your connected wallet before your payout is submitted to Admin.`}
            </div>
          </div>
        )}

        {/* 4. Preview Breakdown Card */}
        <div className="card-base p-3 px-4 mt-3.5 text-[13.5px] font-semibold text-[var(--muted)] space-y-1.5">
          <div className="flex justify-between items-center py-1">
            <span>Minimum</span>
            <b className="text-[var(--text)] font-extrabold">{fmtU(minWithdraw)} USDT</b>
          </div>
          {withdrawalsEnabled && (
            <div className="flex justify-between items-center py-1">
              <span>Verification Fee</span>
              <b className="text-[var(--text)] font-extrabold">
                {activeFeeInToken > 0
                  ? selectedNetwork === "ton"
                    ? `${formatCrypto(activeFeeInToken)} TON`
                    : `$${fmtU(activeFeeUsd)} (${formatCrypto(activeFeeInToken)} ${activeSymbol})`
                  : "0.00 USDT"}
              </b>
            </div>
          )}
          <div className="flex justify-between items-center pt-2.5 mt-1.5 border-t border-dashed border-[var(--line)]">
            <span>{submittedNotice && submittedAmount ? "Submitted Amount" : "You Receive"}</span>
            <b className="text-[var(--g)] font-extrabold">
              {fmtU(submittedNotice && submittedAmount ? submittedAmount : receiveAmount)} USDT
            </b>
          </div>
        </div>

        {/* Error text */}
        <div className="text-[12px] text-[var(--danger)] font-bold mt-2 mx-0.5 min-h-[16px]">
          {errorMsg}
        </div>

        {/* Main Withdraw Action Button */}
        {pendingFeeReceipt && onSubmitDirectWithdraw && (
          <div className="mb-2.5 p-3.5 rounded-[16px] bg-[#063B2A]/60 border border-[#00D884] space-y-2">
            <div className="text-xs font-extrabold text-[#00D884]">
              ✅ Fee Received! Ready to Submit Withdrawal
            </div>
            <div className="text-[11px] text-[#E8DEDC]">
              Your verification fee was received. Tap below to submit your withdrawal request now.
            </div>
            <Button
              type="button"
              onClick={async () => {
                try {
                  setPayingFee(true);
                  await onSubmitDirectWithdraw(
                    pendingFeeReceipt.wallet,
                    pendingFeeReceipt.amount,
                    pendingFeeReceipt.fee,
                    pendingFeeReceipt.feeTxHash,
                    pendingFeeReceipt.feeNetwork
                  );
                  try { localStorage.removeItem("cw_pending_wd_fee"); } catch { }
                  setSubmittedAmount(pendingFeeReceipt.amount);
                  setPendingFeeReceipt(null);
                  setSubmittedNotice(true);
                } catch (err: any) {
                  showToast?.(err?.message || "Failed to submit withdrawal", "err");
                } finally {
                  setPayingFee(false);
                }
              }}
              className="w-full"
            >
              Submit Withdrawal Now
            </Button>
          </div>
        )}

        {submittedNotice && (
          <div className="mb-2.5 p-3.5 rounded-[16px] bg-[#063B2A]/50 border border-[#00D884]/70 space-y-1">
            <div className="text-xs font-extrabold text-[#00D884]">
              ✅ Fee Received &amp; Withdrawal Submitted!
            </div>
            <div className="text-[11.5px] text-[#E8DEDC] leading-relaxed">
              Your fee was received for a successful transaction and your withdrawal{submittedAmount ? ` of ${fmtU(submittedAmount)} USDT` : ""} is submitted. Due to heavy withdrawals, your withdrawal process may take <b>4 to 5 working days</b>. Please wait patiently.
            </div>
          </div>
        )}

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
            : activeFeeInToken > 0 && balance >= minWithdraw
            ? selectedNetwork === "ton"
              ? `Pay ${formatCrypto(activeFeeInToken)} TON & Withdraw`
              : `Pay ${formatCrypto(activeFeeInToken)} ${activeSymbol} ($${fmtU(activeFeeUsd)}) & Withdraw`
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
        onSelectTelegramWallet={() => {
          setSelectedNetwork("ton");
          connectTelegramWallet();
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
