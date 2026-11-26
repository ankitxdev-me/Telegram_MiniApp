"use client";

import React, { useEffect, useState } from "react";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { User } from "@/types";
import { useRouter } from "next/navigation";

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        let tgId = "";
        let initData = "";

        if (typeof window !== "undefined" && (window as any).Telegram?.WebApp) {
          const webApp = (window as any).Telegram.WebApp;
          webApp.ready();
          initData = webApp.initData || "";
          if (webApp.initDataUnsafe?.user?.id) {
            tgId = String(webApp.initDataUnsafe.user.id);
          }
        }

        // Must be accessed strictly through authenticated Telegram WebApp with valid initData
        if (!initData) {
          setDenied(true);
          setLoading(false);
          return;
        }

        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            telegramId: tgId,
            initData,
          }),
        });

        const data = await res.json();
        if (data.ok && data.user) {
          if (data.user.is_admin && String(data.user.telegram_id) === "5778962075") {
            setUser(data.user);
            setSessionToken(data.sessionToken || null);
          } else {
            setDenied(true);
          }
        } else {
          setDenied(true);
        }
      } catch (err) {
        setDenied(true);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#0B0808] flex flex-col items-center justify-center text-white gap-3 font-sans">
        <div className="w-10 h-10 border-2 border-[#00D884] border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-bold text-[#A6B8AE]">Authenticating Admin Access...</div>
      </div>
    );
  }

  if (denied || !user) {
    return (
      <div className="fixed inset-0 bg-[#0B0808] flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="w-16 h-16 rounded-2xl bg-[#421411] border border-[#FF4D55] flex items-center justify-center text-2xl mb-4">
          🚫
        </div>
        <h1 className="text-xl font-extrabold text-white">Access Denied</h1>
        <p className="text-xs text-[#A6B8AE] mt-2 max-w-xs leading-relaxed">
          This panel is restricted exclusively to the system administrator (ID: 5778962075).
        </p>
        <button
          onClick={() => router.push("/")}
          className="mt-6 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-xs font-extrabold text-[#041A11]"
        >
          Return to Mini-App
        </button>
      </div>
    );
  }

  return <AdminPanel user={user} sessionToken={sessionToken} onClose={() => router.push("/")} />;
}
