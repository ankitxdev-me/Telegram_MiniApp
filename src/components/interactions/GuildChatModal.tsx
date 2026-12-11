"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { Country } from "@/types";
import { Flag } from "@/components/ui/Flag";
import { getModeratorForRank } from "@/lib/guildModerators";

interface GuildChatMessage {
  id: number;
  country_code: string;
  user_id: number;
  sender_name: string;
  message: string;
  created_at: string;
  is_me: boolean;
}

interface GuildChatModalProps {
  isOpen: boolean;
  country: Country;
  telegramId: string;
  onClose: () => void;
}

export function GuildChatModal({ isOpen, country, telegramId, onClose }: GuildChatModalProps) {
  const [messages, setMessages] = useState<GuildChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [inputText, setInputText] = useState("");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const moderatorName = getModeratorForRank(country.rank);

  const getAuthPayload = useCallback(() => {
    let storedSession: string | null = null;
    try {
      storedSession = localStorage.getItem("cw_session");
    } catch { }
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    return {
      sessionToken: storedSession || undefined,
      initData: tg?.initData || undefined,
      telegramId,
    };
  }, [telegramId]);

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!country?.code) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "get_guild_chat",
            ...getAuthPayload(),
            data: { countryCode: country.code },
          }),
        });
        const data = await res.json();
        if (data.ok && Array.isArray(data.messages)) {
          setMessages(data.messages);
          setErrorNote(null);
        } else if (!silent) {
          setErrorNote(data.error || "Unable to load guild chat.");
        }
      } catch {
        if (!silent) setErrorNote("Network error loading chat.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [country?.code, getAuthPayload]
  );

  useEffect(() => {
    if (!isOpen) return;
    fetchMessages(false);
    const interval = setInterval(() => {
      fetchMessages(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [isOpen, fetchMessages]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  }, [isOpen, messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setErrorNote(null);
    try {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_guild_chat",
          ...getAuthPayload(),
          data: { countryCode: country.code, message: trimmed },
        }),
      });
      const data = await res.json();
      if (!data.ok || !data.message) {
        setErrorNote(data.error || "Failed to send message.");
        return;
      }
      setMessages((prev) => [...prev, data.message]);
      setInputText("");
      setStatusNote("✓ Message sent & delivered");
      setTimeout(() => setStatusNote(null), 2500);
    } catch {
      setErrorNote("Network error sending message.");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[300] bg-black/85 backdrop-blur-sm flex items-center justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] h-[100dvh] sm:h-[85vh] bg-[#140807] sm:border border-[#51201B] sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 px-3.5 py-3 bg-[#1C0D0C] border-b border-[#301714] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Flag code={country.code} className="w-9 h-9 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[14px] font-extrabold text-white truncate">
                {country.name} Guild Chat
              </div>
              <div className="text-[10.5px] text-[#A6B8AE] font-semibold truncate">
                👑 Mod: <span className="text-[#FFC247]">{moderatorName}</span> • {country.members} Members
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {statusNote && (
              <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-[#063B2A] text-[#00D884] border border-[#008F59]">
                {statusNote}
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchMessages(false)}
              className="w-8 h-8 rounded-xl bg-[#21100F] border border-[#51201B] text-xs text-[#A6B8AE] hover:text-white flex items-center justify-center active:scale-90"
              title="Refresh chat"
            >
              🔄
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-[#301714] text-xs font-bold text-[#A68F8D] hover:text-white flex items-center justify-center active:scale-90"
              title="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {/* Starter Moderator Greeting */}
          <div className="flex flex-col items-start">
            <span className="text-[10px] font-extrabold text-[#FFC247] px-2 mb-0.5 flex items-center gap-1">
              <span>👑 {moderatorName}</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/30 uppercase">
                Guild Mod
              </span>
            </span>
            <div className="max-w-[88%] rounded-2xl rounded-tl-sm px-3 py-2 bg-gradient-to-br from-[#2B1512] to-[#1C0D0C] border border-[#FFC247]/40 text-[12.5px] text-white leading-relaxed shadow-sm">
              👋 Welcome to the <b>{country.name} Guild Chat</b>! I&apos;m <b>{moderatorName}</b>, your Guild Moderator. Talk with your guild members here, plan tasks &amp; invites, and push our Guild to #1! 🚀
            </div>
          </div>

          {loading && messages.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#A6B8AE] font-semibold">
              Loading guild messages...
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.is_me ? "items-end" : "items-start"}`}
              >
                <span
                  className={`text-[10px] font-bold px-2 mb-0.5 ${
                    m.is_me ? "text-[#00D884]" : "text-[#A6B8AE]"
                  }`}
                >
                  {m.is_me ? "You" : m.sender_name}
                </span>
                <div
                  className={`max-w-[84%] rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed break-words shadow-sm ${
                    m.is_me
                      ? "rounded-tr-sm bg-[#063B2A] border border-[#00D884]/50 text-white"
                      : "rounded-tl-sm bg-[#21100F] border border-[#51201B] text-[#F3F4F6]"
                  }`}
                >
                  <div>{m.message}</div>
                  <div className="flex items-center justify-end gap-1.5 mt-1 text-[9px] text-[#A6B8AE]/80">
                    <span>
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {m.is_me && <span className="text-[#00D884] font-bold">✓ Delivered</span>}
                  </div>
                </div>
              </div>
            ))
          )}

          {errorNote && (
            <div className="text-center text-[11px] font-bold text-[#FF4D55] bg-[#421411] border border-[#71302A] rounded-xl py-1.5 px-3">
              {errorNote}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Text-Only Input Bar */}
        <form
          onSubmit={handleSend}
          className="shrink-0 px-3 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-[#1C0D0C] border-t border-[#301714] flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            maxLength={400}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Message ${country.name} Guild (text only)...`}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#0B0808] border border-[#51201B] text-[13px] text-white placeholder-[#8E7573] focus:outline-none focus:border-[#00D884]"
          />
          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-xs shadow-md active:scale-95 disabled:opacity-50"
          >
            {sending ? "..." : "Send ➤"}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
