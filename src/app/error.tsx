"use client";

import React, { useEffect } from "react";
import Image from "next/image";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App Client Error Caught:", error);
  }, [error]);

  const botLink = "https://t.me/ChristmasWalletBot";

  return (
    <div className="fixed inset-0 z-[1000] bg-[radial-gradient(ellipse_at_50%_35%,#391513,#0B0808_75%)] flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] rounded-[24px] bg-[#210E0C] border border-[#51201B] p-6 text-center shadow-2xl relative">
        <Image
          src="/assets/country_wallet_logo.webp"
          alt="Christmas Wallet"
          width={180}
          height={70}
          className="w-[180px] mx-auto object-contain mb-4"
          priority
        />
        <div className="text-3xl mb-2">🎄</div>
        <h2 className="text-lg font-black text-white mb-2">Please Launch via Telegram</h2>
        <p className="text-xs text-[#A68F8D] leading-relaxed mb-5">
          For wallet security and live reward synchronisation, please open this app inside Telegram via @ChristmasWalletBot.
        </p>

        <div className="space-y-2">
          <a
            href={botLink}
            className="w-full py-3 rounded-[14px] bg-gradient-to-r from-[#0088cc] to-[#00b4d8] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg"
          >
            <span>Open in Telegram</span>
            <span>↗</span>
          </a>

          <button
            onClick={() => {
              try {
                localStorage.removeItem("cw_wallet_data");
              } catch {}
              reset();
            }}
            className="w-full py-2.5 rounded-[14px] bg-[#140807] border border-[#3A1412] text-xs font-bold text-[#A6B8AE] hover:text-white"
          >
            Refresh & Clear Cache
          </button>
        </div>
      </div>
    </div>
  );
}
