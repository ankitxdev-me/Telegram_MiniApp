"use client";

import React from "react";
import { BottomSheet } from "@/components/interactions/BottomSheet";

interface ConnectWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTon: () => void;
  onSelectWalletConnect: () => void;
  tonAddress?: string | null;
  evmAddress?: string | null;
}

export function ConnectWalletModal({
  isOpen,
  onClose,
  onSelectTon,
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
          Choose how you want to connect your wallet
        </div>

        <div className="space-y-3 mb-4">
          {/* Option 1: TON Wallet (Telegram Wallet / Tonkeeper) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectTon();
            }}
            className="w-full p-3.5 rounded-[16px] bg-gradient-to-r from-[#0098EA]/20 to-[#0098EA]/10 border-[1.5px] border-[#0098EA]/60 hover:border-[#0098EA] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-[#0098EA] flex items-center justify-center text-[20px] flex-shrink-0 shadow">
              💎
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-black text-white">TON Wallet</span>
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[#0098EA] text-white uppercase">
                  Telegram Instant
                </span>
              </div>
              <div className="text-[11.5px] text-[#A6B8AE] font-semibold mt-0.5">
                {tonAddress
                  ? `Connected: ${tonAddress.slice(0, 6)}...${tonAddress.slice(-4)}`
                  : "Connect Telegram Wallet, Tonkeeper, or MyTonWallet"}
              </div>
            </div>
            <span className="text-[#5AC8FA] text-lg font-bold">›</span>
          </button>

          {/* Option 2: WalletConnect (Trust Wallet / MetaMask) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectWalletConnect();
            }}
            className="w-full p-3.5 rounded-[16px] bg-[var(--card2)] border-[1.5px] border-[#71302A] hover:border-[var(--g)] flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="w-11 h-11 rounded-[12px] bg-gradient-to-br from-[#3B99FC] to-[#00D884] flex items-center justify-center text-[20px] flex-shrink-0 shadow">
              🦊
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-black text-white">WalletConnect</span>
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-[var(--g)] border border-emerald-500/40 uppercase">
                  BSC / EVM
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                {evmAddress
                  ? `Connected: ${evmAddress.slice(0, 6)}...${evmAddress.slice(-4)}`
                  : "Automatically opens Trust Wallet, MetaMask, etc."}
              </div>
            </div>
            <span className="text-[var(--g)] text-lg font-bold">›</span>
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
