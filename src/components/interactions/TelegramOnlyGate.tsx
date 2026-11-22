"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";

interface TelegramOnlyGateProps {
  onRetry?: () => void;
  botUsername?: string;
}

export function TelegramOnlyGate({
  onRetry,
  botUsername = "ChristmasWalletBot",
}: TelegramOnlyGateProps) {
  const [copied, setCopied] = useState(false);
  const botLink = `https://t.me/${botUsername}`;

  const handleCopy = () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(botLink).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        }).catch(() => fallbackCopy());
      } else {
        fallbackCopy();
      }
    } catch {
      fallbackCopy();
    }
  };

  const fallbackCopy = () => {
    try {
      if (typeof document !== "undefined") {
        const el = document.createElement("textarea");
        el.value = botLink;
        el.setAttribute("readonly", "");
        el.style.position = "absolute";
        el.style.left = "-9999px";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {}
  };

  const handleOpenTelegram = () => {
    if (typeof window !== "undefined") {
      window.location.href = botLink;
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[radial-gradient(ellipse_at_50%_35%,#391513,#0B0808_75%)] flex items-center justify-center p-4">
      <div className="w-full max-w-[390px] rounded-[24px] bg-gradient-to-b from-[#250E0C] to-[#120605] border border-[#51201B] p-6 text-center shadow-[0_12px_40px_rgba(0,0,0,0.65)] relative overflow-hidden animate-fadeUp">
        {/* Ambient Top Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-20 bg-[#00D884]/10 blur-2xl pointer-events-none rounded-full" />

        {/* Christmas Wallet Logo */}
        <div className="relative mb-5 pt-1">
          <Image
            src="/assets/country_wallet_logo.webp"
            alt="Christmas Wallet"
            width={180}
            height={70}
            className="w-[180px] mx-auto object-contain drop-shadow-[0_4px_18px_rgba(215,25,32,0.35)] animate-floaty"
            priority
          />
        </div>

        {/* Telegram Badge & Heading */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0088cc]/15 border border-[#0088cc]/30 text-[#29b6f6] text-[12px] font-black uppercase tracking-wider mb-3">
          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
          </svg>
          <span>Telegram Mini App</span>
        </div>

        <h2 className="text-[20px] font-black text-white leading-tight mb-2">
          Please Open in Telegram
        </h2>

        <p className="text-[13px] text-[#A68F8D] font-medium leading-relaxed mb-6 px-1">
          For wallet security and daily USDT rewards, this app must be launched inside the official{" "}
          <b className="text-white">Telegram</b> app. Web browser access without an authenticated Telegram account is restricted.
        </p>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <Button
            onClick={handleOpenTelegram}
            className="w-full min-h-[48px] text-[15px] font-black flex items-center justify-center gap-2 bg-gradient-to-r from-[#0088cc] to-[#00b4d8] hover:from-[#0099e6] hover:to-[#00c4ec] shadow-[0_4px_16px_rgba(0,136,204,0.35)]"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
            </svg>
            <span>Launch @{botUsername}</span>
          </Button>

          <button
            onClick={handleCopy}
            className="w-full min-h-[44px] rounded-[14px] bg-[#1A0B0A] border border-[#3A1412] text-[#D5A7A5] hover:text-white hover:border-[#51201B] text-[13px] font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            {copied ? (
              <span className="text-[#00D884]">✓ Link Copied to Clipboard!</span>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span>Copy Bot Link</span>
              </>
            )}
          </button>

          {onRetry && (
            <button
              onClick={onRetry}
              className="text-[12px] text-[#A68F8D] hover:text-[#00D884] font-bold py-1.5 transition-colors"
            >
              🔄 Refresh & Re-authenticate
            </button>
          )}
        </div>

        {/* Footer info */}
        <div className="mt-5 pt-3 border-t border-[#301714] text-[11px] text-[#715452] font-semibold">
          CHRISTMAS WALLET · Official Verified App
        </div>
      </div>
    </div>
  );
}
