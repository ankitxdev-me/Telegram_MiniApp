"use client";

import React from "react";
import { BottomSheet } from "@/components/interactions/BottomSheet";

interface ConnectWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTelegramWallet: () => void;
  onSelectTonkeeper?: () => void;
  onSelectWalletConnect: () => void;
  tonAddress?: string | null;
  evmAddress?: string | null;
}

export function ConnectWalletModal({
  isOpen,
  onClose,
  onSelectTelegramWallet,
  onSelectTonkeeper,
  onSelectWalletConnect,
  tonAddress,
  evmAddress,
}: ConnectWalletModalProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col">
        <div className="text-[19px] font-extrabold text-center text-white mb-1">
          Connect Your Wallet
        </div>
        <div className="text-[12.5px] text-[var(--muted)] text-center font-semibold mb-4">
          Select a wallet to connect instantly
        </div>

        <div className="space-y-2.5 mb-4">
          {/* Option 1: Telegram Wallet (Instant inside Telegram) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectTelegramWallet();
            }}
            className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[var(--g)]/60 hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-[var(--g)] text-[var(--gtxt)] flex items-center justify-center text-[20px] flex-shrink-0 shadow">
              ✈️
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-black text-[var(--text)]">Telegram Wallet</span>
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[rgba(0,216,132,0.16)] text-[var(--g)] border border-[rgba(0,216,132,0.4)] uppercase">
                  Instant
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                {tonAddress
                  ? `Connected: ${tonAddress.slice(0, 6)}...${tonAddress.slice(-4)}`
                  : "Direct Telegram TON Wallet connection"}
              </div>
            </div>
            <span className="text-[var(--g)] text-lg font-bold">›</span>
          </button>

          {/* Option 2: Tonkeeper (TON) */}
          {onSelectTonkeeper && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectTonkeeper();
              }}
              className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[#51201B] hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
            >
              <div className="w-11 h-11 rounded-[12px] bg-[var(--card3)] border border-[#71302A] flex items-center justify-center text-[20px] flex-shrink-0 shadow">
                💎
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14.5px] font-black text-[var(--text)]">Tonkeeper</span>
                  <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[var(--card3)] text-[var(--gold)] border border-[#71302A] uppercase">
                    TON
                  </span>
                </div>
                <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                  Opens Tonkeeper &amp; returns to Mini App
                </div>
              </div>
              <span className="text-[var(--muted)] text-lg font-bold">›</span>
            </button>
          )}

          {/* Option 3: WalletConnect (Trust Wallet / MetaMask) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectWalletConnect();
            }}
            className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[#51201B] hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-[var(--card3)] border border-[#71302A] flex items-center justify-center text-[20px] flex-shrink-0 shadow">
              🦊
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-black text-[var(--text)]">WalletConnect</span>
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[var(--card3)] text-[var(--g)] border border-[#71302A] uppercase">
                  BSC / ETH / POL
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                {evmAddress
                  ? `Connected: ${evmAddress.slice(0, 6)}...${evmAddress.slice(-4)}`
                  : "Redirects to Trust Wallet, MetaMask, etc."}
              </div>
            </div>
            <span className="text-[var(--muted)] text-lg font-bold">›</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-[12px] bg-[var(--card2)] border border-[#51201B] text-[13px] font-bold text-[var(--muted)] hover:text-white"
        >
          Cancel
        </button>
      </div>
    </BottomSheet>
  );
}
