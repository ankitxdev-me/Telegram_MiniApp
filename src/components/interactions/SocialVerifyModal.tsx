"use client";

import React, { useEffect, useState } from "react";
import { Task } from "@/types";
import { fmtU } from "@/lib/utils";

interface SocialVerifyModalProps {
  task: Task | null;
  onClose: () => void;
  onComplete: (task: Task, socialUsername: string) => void;
}

export function SocialVerifyModal({ task, onClose, onComplete }: SocialVerifyModalProps) {
  const [username, setUsername] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setUsername("");
    setIsSubmitting(false);
    setErrorMsg("");
  }, [task?.id]);

  if (!task) return null;

  const handleStartVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim().replace(/^@+/, "");
    if (clean.length < 2) {
      setErrorMsg("Please enter a valid social username (at least 2 characters).");
      return;
    }
    setErrorMsg("");
    setIsSubmitting(true);
    setTimeout(() => {
      onComplete(task, clean);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeUp">
      <div className="w-full max-w-sm rounded-2xl bg-gradient-to-b from-[#261110] to-[#160A09] border border-[#71302A] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-white">{task.title}</div>
            <div className="text-xs font-bold text-[#00D884] mt-0.5">
              Reward: +{fmtU(task.reward_usdt)} USDT
              {task.reward_points ? ` • +${task.reward_points} pts` : ""}
            </div>
          </div>
          {!isSubmitting && (
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 rounded-lg bg-[#301714] text-xs font-bold text-[#A6B8AE] hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {!isSubmitting ? (
          <form onSubmit={handleStartVerify} className="space-y-3">
            <div>
              <label className="text-[11.5px] text-[#A6B8AE] font-semibold block mb-1.5">
                Enter your Social Username (Instagram / X / etc.) for verification:
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                placeholder="@your_username"
                maxLength={64}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F0706] border border-[#51201B] text-sm text-white focus:outline-none focus:border-[#00D884]"
              />
              {errorMsg && <div className="text-[11px] text-[#FF4D55] font-semibold mt-1">{errorMsg}</div>}
            </div>

            {task.url && (
              <button
                type="button"
                onClick={() => {
                  const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
                  if (tg?.openLink && task.url?.startsWith("http")) tg.openLink(task.url);
                  else if (typeof window !== "undefined") window.open(task.url, "_blank");
                }}
                className="w-full py-2 rounded-xl bg-[#21100F] border border-[#51201B] text-xs font-bold text-[#FFC247] hover:bg-[#301714]"
              >
                Open Social Page Again ↗
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 rounded-xl bg-[#301714] text-xs font-bold text-[#A6B8AE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-xs font-extrabold text-[#041A11] shadow-lg active:scale-95"
              >
                Submit
              </button>
            </div>
          </form>
        ) : (
          <div className="py-5 space-y-2.5 text-center">
            <div className="w-9 h-9 mx-auto rounded-full border-4 border-[#00D884]/25 border-t-[#00D884] animate-spin" />
            <div className="text-sm font-extrabold text-white">Submitting...</div>
          </div>
        )}
      </div>
    </div>
  );
}
