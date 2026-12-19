"use client";

import React from "react";
import { BottomSheet } from "@/components/interactions/BottomSheet";

interface ConnectWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTelegramWallet: () => void;
  onSelectWalletConnect: () => void;
  tonAddress?: string | null;
  evmAddress?: string | null;
}

export function ConnectWalletModal({
  isOpen,
  onClose,
  onSelectTelegramWallet,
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
          {/* Option 1: Walt (ex. Wallet — Built into Telegram) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectTelegramWallet();
            }}
            className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[var(--g)]/60 hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-gradient-to-br from-[#29B6FF] to-[#007AFF] flex items-center justify-center flex-shrink-0 shadow">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4.5 5.5L8.2 5.5L11.2 12L8.2 18.5L4.5 18.5L7.5 12L4.5 5.5ZM10.2 5.5L13.9 5.5L16.9 12L13.9 18.5L10.2 18.5L13.2 12L10.2 5.5ZM15.9 5.5L19.5 5.5L21.5 12L19.5 18.5L15.9 18.5L18.4 12L15.9 5.5Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-black text-[var(--text)]">Walt</span>
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[rgba(0,216,132,0.16)] text-[var(--g)] border border-[rgba(0,216,132,0.4)] uppercase">
                  Instant
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                {tonAddress
                  ? `Connected: ${tonAddress.slice(0, 6)}...${tonAddress.slice(-4)}`
                  : "Walt (ex. Wallet) — Built-in Telegram TON"}
              </div>
            </div>
            <span className="text-[var(--g)] text-lg font-bold">›</span>
          </button>

          {/* Option 2: WalletConnect (Trust Wallet / MetaMask) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectWalletConnect();
            }}
            className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[#51201B] hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-[#3B99FC] flex items-center justify-center flex-shrink-0 shadow">
              <svg width="26" height="16" viewBox="0 0 26 16" fill="none" aria-hidden="true">
                <path
                  d="M5.3 3.2C9.6-1 16.4-1 20.7 3.2l.5.5c.2.2.2.6 0 .8l-1.7 1.7c-.1.1-.3.1-.4 0l-.7-.7c-3-2.9-7.8-2.9-10.8 0l-.8.7c-.1.1-.3.1-.4 0L4.7 4.5c-.2-.2-.2-.6 0-.8l.6-.5zm19 3.5l1.5 1.5c.2.2.2.6 0 .8l-6.8 6.7c-.2.2-.6.2-.8 0l-4.8-4.7c-.1-.1-.2-.1-.3 0l-4.8 4.7c-.2.2-.6.2-.8 0L.2 9c-.2-.2-.2-.6 0-.8l1.5-1.5c.2-.2.6-.2.8 0l4.8 4.7c.1.1.2.1.3 0l4.8-4.7c.2-.2.6-.2.8 0l4.8 4.7c.1.1.2.1.3 0l4.8-4.7c.2-.2.6-.2.8 0z"
                  fill="#FFFFFF"
                />
              </svg>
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
                  : "Trust Wallet, MetaMask & EVM wallets"}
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
