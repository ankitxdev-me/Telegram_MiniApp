"use client";

import React, { useEffect, useRef, useState } from "react";
import { Settings } from "@/types";

interface StartupNoticeModalProps {
  settings: Settings;
  isReady: boolean;
}

const SESSION_KEY = "cw_startup_notice_seen";

export function StartupNoticeModal({ settings, isReady }: StartupNoticeModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const checkedRef = useRef(false);

  useEffect(() => {
    if (!isReady || checkedRef.current) return;
    checkedRef.current = true;

    if (settings.startup_notice_enabled === false) return;
    const title = (settings.startup_notice_title || "").trim();
    const body = (settings.startup_notice_body || "").trim();
    if (!title && !body) return;

    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch { }

    setIsOpen(true);
  }, [isReady, settings.startup_notice_enabled, settings.startup_notice_title, settings.startup_notice_body]);

  if (!isOpen) return null;

  const title = settings.startup_notice_title?.trim() || "🎉 Big Withdrawal Announcement!";
  const body =
    settings.startup_notice_body?.trim() ||
    "🚀 Big Withdrawals are opening soon! Keep completing daily tasks, claiming your streak, and growing your Guild rank so your balance is ready when payouts go live.";

  return (
    <div className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeUp">
      <div className="w-full max-w-sm rounded-2xl bg-gradient-to-b from-[#2B1210] to-[#160A09] border border-[#FFC247]/60 p-5 shadow-[0_10px_40px_rgba(255,194,71,0.18)] space-y-3.5 relative">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="absolute top-3.5 right-3.5 w-7 h-7 rounded-lg bg-[#301714] text-xs font-bold text-[#A6B8AE] hover:text-white flex items-center justify-center"
          aria-label="Close notice"
        >
          ✕
        </button>

        <div className="flex items-center gap-2 pr-8">
          <span className="px-2 py-0.5 rounded-full bg-[#FFC247]/15 border border-[#FFC247]/40 text-[10px] font-black uppercase tracking-wider text-[#FFC247]">
            📣 Notice
          </span>
        </div>

        <h3 className="text-base font-extrabold text-white leading-snug">{title}</h3>

        <div className="p-3.5 rounded-xl bg-[#120706]/90 border border-[#51201B] text-xs text-[#E8DEDC] leading-relaxed whitespace-pre-line max-h-[45vh] overflow-y-auto">
          {body}
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-xs shadow-lg active:scale-95 transition-transform"
        >
          Got It, Let&apos;s Earn! 🚀
        </button>
      </div>
    </div>
  );
}
