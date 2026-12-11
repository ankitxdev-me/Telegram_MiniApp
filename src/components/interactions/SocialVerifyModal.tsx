"use client";

import React, { useEffect, useState } from "react";
import { Task } from "@/types";
import { fmtU } from "@/lib/utils";

interface SocialVerifyModalProps {
  task: Task | null;
  onClose: () => void;
  onComplete: (task: Task, socialUsername: string) => Promise<boolean>;
}

const VERIFY_SECONDS = 25;

export function SocialVerifyModal({ task, onClose, onComplete }: SocialVerifyModalProps) {
  const [username, setUsername] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setUsername("");
    setSecondsLeft(0);
    setIsVerifying(false);
    setIsSubmitting(false);
    setErrorMsg("");
  }, [task?.id]);

  useEffect(() => {
    if (!isVerifying || secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [isVerifying, secondsLeft]);

  useEffect(() => {
    if (!isVerifying || secondsLeft !== 0 || !task || isSubmitting) return;
    const clean = username.trim().replace(/^@+/, "");
    setIsSubmitting(true);
    onComplete(task, clean)
      .then((ok) => {
        if (ok) {
          onClose();
        } else {
          setIsVerifying(false);
          setIsSubmitting(false);
          setErrorMsg("Verification failed. Please try again.");
        }
      })
      .catch(() => {
        setIsVerifying(false);
        setIsSubmitting(false);
        setErrorMsg("Network error. Please try again.");
      });
  }, [isVerifying, secondsLeft, task, isSubmitting, username, onComplete, onClose]);

  if (!task) return null;

  const progressPct = isVerifying
    ? Math.min(100, Math.round(((VERIFY_SECONDS - secondsLeft) / VERIFY_SECONDS) * 100))
    : 0;

  let statusText = "Connecting to social platform...";
  if (secondsLeft <= 17 && secondsLeft > 8) {
    statusText = `Checking @${username.trim().replace(/^@+/, "")} activity...`;
  } else if (secondsLeft <= 8) {
    statusText = "Confirming completion & crediting wallet...";
  }

  const handleStartVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim().replace(/^@+/, "");
    if (clean.length < 2) {
      setErrorMsg("Please enter a valid social username (at least 2 characters).");
      return;
    }
    setErrorMsg("");
    setSecondsLeft(VERIFY_SECONDS);
    setIsVerifying(true);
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
          {!isVerifying && (
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 rounded-lg bg-[#301714] text-xs font-bold text-[#A6B8AE] hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {!isVerifying ? (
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
                Verify &amp; Claim
              </button>
            </div>
          </form>
        ) : (
          <div className="py-3 space-y-3 text-center">
            <div className="w-11 h-11 mx-auto rounded-full border-4 border-[#00D884]/25 border-t-[#00D884] animate-spin" />
            <div>
              <div className="text-sm font-extrabold text-white">
                {isSubmitting ? "Finalizing reward..." : `Verifying... ${secondsLeft}s`}
              </div>
              <div className="text-[11.5px] text-[#A6B8AE] mt-1">{statusText}</div>
            </div>
            <div className="w-full h-2 rounded-full bg-[#0F0706] border border-[#51201B] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00D884] to-[#FFC247] transition-all duration-1000"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="text-[10.5px] text-[#8E7573]">
              Please keep this window open until verification completes.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
