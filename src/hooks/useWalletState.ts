"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  User,
  Settings,
  Task,
  TaskState,
  TaskMode,
  TaskCategory,
  DailyCheckin,
  Country,
  Transaction,
  Withdrawal,
  LeaderboardEntry,
  GuildMember,
  NFTItem,
  UserNFT,
  NFTOwnerEntry,
  TabId,
} from "@/types";
import {
  initialUser,
  initialSettings,
  initialCategories,
  initialCheckin,
  initialTasks,
  initialCountries,
  initialGuildMembers,
  initialTransactions,
  initialWithdrawals,
  initialReferralStats,
  initialGlobalLeaderboard,
  initialCountryLeaderboard,
} from "@/data/mockData";
import { copyText, fmtU } from "@/lib/utils";

// v8 supports Christmas Wallet branding
const STORAGE_KEY = "christmas_wallet_persistent_state_v8";
const MONETAG_ZONE = process.env.NEXT_PUBLIC_MONETAG_ZONE || "";
const MONETAG_INAPP_ZONE = process.env.NEXT_PUBLIC_MONETAG_INAPP_ZONE || "12319638";

function formatTasksList(rawTasks: any[]): Task[] {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks.map((st: any) => {
    return {
      id: Number(st.id),
      title: String(st.title || ""),
      category: String(st.category || "daily"),
      reward_usdt: Number(st.reward_usdt) || 0.10,
      reward_points: Number(st.reward_points) || 5,
      mode: (st.mode || "link") as TaskMode,
      state: (st.user_state || st.state || "available") as TaskState,
      url: st.url || undefined,
      description: st.description || "",
      max_ads: (st.mode === "ad" || st.mode === "popup") ? (Number(st.max_ads) || 10) : (Number(st.max_ads) || 0),
      ads_done: Number(st.ads_done) || 0,
      reset_in: Number(st.reset_in) || 0,
      total_links: Number(st.total_links) || 1,
      links_done: Number(st.links_done) || 0,
      links_total: Number(st.total_links || st.links_total) || 1,
      is_active: st.is_active !== undefined ? Number(st.is_active) : 1,
    };
  });
}

async function playMonetagAd(zoneId: string = MONETAG_ZONE): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const getShow = () => zoneId ? (window as any)["show_" + zoneId] : null;

  // Wait up to 5 seconds for Monetag SDK to initialize
  if (typeof getShow() !== "function") {
    await new Promise<void>((resolve) => {
      const start = Date.now();
      const interval = setInterval(() => {
        if (typeof getShow() === "function" || Date.now() - start > 5000) {
          clearInterval(interval);
          resolve();
        }
      }, 150);
    });
  }

  const showFn = getShow();
  if (typeof showFn === "function") {
    try {
      await showFn();
      return true;
    } catch (err) {
      console.warn("Monetag ad was not completed or closed early:", err);
      return false;
    }
  } else {
    console.warn("Monetag SDK not ready or blocked by adblocker:", { zoneId, showFn });
    return false; // Do NOT reward if ad did not show!
  }
}

async function playMonetagPopup(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const getShow = () => MONETAG_ZONE ? (window as any)["show_" + MONETAG_ZONE] : null;

  if (typeof getShow() !== "function") {
    await new Promise<void>((resolve) => {
      const start = Date.now();
      const interval = setInterval(() => {
        if (typeof getShow() === "function" || Date.now() - start > 5000) {
          clearInterval(interval);
          resolve();
        }
      }, 150);
    });
  }

  const showFn = getShow();
  if (typeof showFn === "function") {
    try {
      await Promise.all([
        showFn('pop'),
        new Promise<void>((resolve) => setTimeout(resolve, 5000)),
      ]);
      return true;
    } catch (err) {
      console.warn("Monetag popup ad was closed or error:", err);
      return false;
    }
  } else {
    console.warn("Monetag SDK not ready or blocked by adblocker");
    return false;
  }
}

async function playMonetagInApp(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const getShow = () => MONETAG_ZONE ? (window as any)["show_" + MONETAG_ZONE] : null;

  if (typeof getShow() !== "function") {
    await new Promise<void>((resolve) => {
      const start = Date.now();
      const interval = setInterval(() => {
        if (typeof getShow() === "function" || Date.now() - start > 5000) {
          clearInterval(interval);
          resolve();
        }
      }, 150);
    });
  }

  const showFn = getShow();
  if (typeof showFn === "function") {
    try {
      await Promise.all([
        showFn({
          type: "inApp",
          inAppSettings: {
            frequency: 1,
            capping: 0.01,
            interval: 0,
            timeout: 0,
            everyPage: true,
          },
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 5000)),
      ]);
      return true;
    } catch (err) {
      console.warn("Monetag inApp ad was closed or error:", err);
      return false;
    }
  } else {
    console.warn("Monetag SDK not ready or blocked by adblocker");
    return false;
  }
}

export function useWalletState() {
  // Navigation
  const [currentTab, setCurrentTab] = useState<TabId>("home");

  // Core Data
  const [user, setUser] = useState<User>(initialUser);
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [categories] = useState<TaskCategory[]>(initialCategories);
  const [checkin, setCheckin] = useState<DailyCheckin>(initialCheckin);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [countries, setCountries] = useState<Country[]>(initialCountries);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>(initialGuildMembers);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>(initialWithdrawals);
  const [referralStats, setReferralStats] = useState(initialReferralStats);
  const [globalLeaderboard, setGlobalLeaderboard] = useState<LeaderboardEntry[]>(initialGlobalLeaderboard);
  const [countryLeaderboard, setCountryLeaderboard] = useState<LeaderboardEntry[]>(initialCountryLeaderboard);
  const [nfts, setNfts] = useState<NFTItem[]>([]);
  const [userNfts, setUserNfts] = useState<UserNFT[]>([]);
  const [nftOwners, setNftOwners] = useState<NFTOwnerEntry[]>([]);

  // UI state
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isBrowserBlocked, setIsBrowserBlocked] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(true);
  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(false);
  const [isAdPlaying, setIsAdPlaying] = useState<boolean>(false);
  const adLockRef = useRef(false);

  // Tick 3h cooldown timers live every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTasks((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (t.reset_in && t.reset_in > 0) {
            changed = true;
            const rem = t.reset_in - 1;
            if (rem <= 0 && t.state === "cooldown") {
              return { ...t, reset_in: 0, ads_done: 0, state: "available" as TaskState };
            }
            return { ...t, reset_in: rem };
          }
          return t;
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const [toastMessage, setToastMessage] = useState<{ message: string; type: "ok" | "err" | "" } | null>(null);
  const [confettiState, setConfettiState] = useState<{ active: boolean; x?: number; y?: number }>({ active: false });

  // Modals state
  const [visitingTasks, setVisitingTasks] = useState<Record<number, number>>({});
  const [joiningCountry, setJoiningCountry] = useState<Country | null>(null);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isJoinLoading, setIsJoinLoading] = useState(false);

  const [withdrawReview, setWithdrawReview] = useState<{
    isOpen: boolean;
    address: string;
    amount: number;
    fee: number;
    receiveAmount: number;
    feeTxHash?: string | null;
    feeNetwork?: string | null;
    loading: boolean;
  }>({
    isOpen: false,
    address: "",
    amount: 0,
    fee: 0,
    receiveAmount: 0,
    feeTxHash: null,
    feeNetwork: null,
    loading: false,
  });

  const [isTransactionsModalOpen, setIsTransactionsModalOpen] = useState(false);
  const [isWithdrawalsModalOpen, setIsWithdrawalsModalOpen] = useState(false);
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    icon: string;
    title: string;
    message: string;
  }>({
    isOpen: false,
    icon: "✅",
    title: "",
    message: "",
  });

  const [socialVerifyTask, setSocialVerifyTask] = useState<Task | null>(null);

  const [mandatoryChannelsModal, setMandatoryChannelsModal] = useState<{
    isOpen: boolean;
    mode: "app_access" | "checkin";
    loading?: boolean;
    channels: Array<{
      id: number;
      title: string;
      url: string;
      joinUrl: string;
      reward_usdt?: number;
      reward_points?: number;
      alreadyClaimed?: boolean;
    }>;
  }>({
    isOpen: false,
    mode: "checkin",
    loading: false,
    channels: [],
  });

  // Reference for stable state persistence
  const stateRef = useRef({ user, checkin, tasks, transactions, withdrawals, referralStats, countries, guildMembers, globalLeaderboard, countryLeaderboard });
  useEffect(() => {
    stateRef.current = { user, checkin, tasks, transactions, withdrawals, referralStats, countries, guildMembers, globalLeaderboard, countryLeaderboard };
  }, [user, checkin, tasks, transactions, withdrawals, referralStats, countries, guildMembers, globalLeaderboard, countryLeaderboard]);

  const savePersistentData = useCallback(
    (data: {
      user?: User;
      checkin?: DailyCheckin;
      tasks?: Task[];
      transactions?: Transaction[];
      withdrawals?: Withdrawal[];
      referralStats?: typeof referralStats;
      countries?: Country[];
      guildMembers?: GuildMember[];
      globalLeaderboard?: LeaderboardEntry[];
      countryLeaderboard?: LeaderboardEntry[];
    }) => {
      try {
        const current = {
          user: data.user || stateRef.current.user,
          checkin: data.checkin || stateRef.current.checkin,
          tasks: data.tasks || stateRef.current.tasks,
          transactions: data.transactions || stateRef.current.transactions,
          withdrawals: data.withdrawals || stateRef.current.withdrawals,
          referralStats: data.referralStats || stateRef.current.referralStats,
          countries: data.countries || stateRef.current.countries,
          guildMembers: data.guildMembers || stateRef.current.guildMembers,
          globalLeaderboard: data.globalLeaderboard || stateRef.current.globalLeaderboard,
          countryLeaderboard: data.countryLeaderboard || stateRef.current.countryLeaderboard,
        };
        // Immediately mutate stateRef.current so sequential calls don't overwrite with stale data
        stateRef.current = { ...stateRef.current, ...current };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch { }
    },
    []
  );

  // 1. Initial Mount: Load LocalStorage IMMEDIATELY (prevents any reset to 0 on refresh)
  useEffect(() => {
    // Check if running inside Telegram Mini App
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    let initDataString = tg?.initData || "";
    if (!initDataString && typeof window !== "undefined" && window.location.hash?.includes("tgWebAppData")) {
      const hash = window.location.hash.substring(1);
      const hashParams = new URLSearchParams(hash);
      const raw = hashParams.get("tgWebAppData");
      if (raw) initDataString = decodeURIComponent(raw);
    }

    let savedSession: string | null = null;
    try {
      savedSession = localStorage.getItem("cw_session");
    } catch { }

    // INSTANT STANDALONE BROWSER LOCKDOWN:
    // If not inside Telegram and no verified session exists, block IMMEDIATELY!
    if (!initDataString && !savedSession) {
      setIsBrowserBlocked(true);
      setIsAuthenticating(false);
      return;
    }

    try {
      const savedHide = localStorage.getItem("cw_hide");
      if (savedHide === "1") setIsBalanceHidden(true);
      if (savedSession) setSessionToken(savedSession);

      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Security: Never grant admin privileges from unverified local cache!
        if (parsed.user) {
          setUser({ ...parsed.user, is_admin: false });
        }
        if (parsed.settings) setSettings(parsed.settings);
        if (parsed.checkin) setCheckin(parsed.checkin);
        if (parsed.tasks && Array.isArray(parsed.tasks)) {
          const sanitizedTasks = parsed.tasks.map((t: Task) =>
            t.mode === "ad" || t.mode === "popup" ? { ...t, state: "available" as TaskState } : t
          );
          setTasks(sanitizedTasks);
        }
        if (parsed.transactions && Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
        if (parsed.withdrawals && Array.isArray(parsed.withdrawals)) {
          const validWd = parsed.withdrawals.filter((w: any) => !String(w.id || "").startsWith("wd-"));
          setWithdrawals(validWd);
        }
        if (parsed.referralStats) setReferralStats(parsed.referralStats);
        if (parsed.countries && Array.isArray(parsed.countries)) setCountries(parsed.countries);
        if (parsed.guildMembers && Array.isArray(parsed.guildMembers)) setGuildMembers(parsed.guildMembers);
        if (parsed.globalLeaderboard && Array.isArray(parsed.globalLeaderboard)) setGlobalLeaderboard(parsed.globalLeaderboard);
        if (parsed.countryLeaderboard && Array.isArray(parsed.countryLeaderboard)) setCountryLeaderboard(parsed.countryLeaderboard);
      }
    } catch { }

    // 2. Telegram Auth & Server Database Synchronization
    try {
      tg?.ready?.();
      tg?.expand?.();

      let tgUser = tg?.initDataUnsafe?.user;

      if (!initDataString && typeof window !== "undefined" && window.location.hash) {
        const hash = window.location.hash.substring(1);
        const hashParams = new URLSearchParams(hash);
        const tgWebAppData = hashParams.get("tgWebAppData");
        if (tgWebAppData) {
          initDataString = decodeURIComponent(tgWebAppData);
          const innerParams = new URLSearchParams(initDataString);
          const userJson = innerParams.get("user");
          if (userJson) {
            try {
              tgUser = JSON.parse(userJson);
            } catch { }
          }
        }
      }

      let refParam: string | null = null;
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        refParam = urlParams.get("ref") || urlParams.get("startapp") || urlParams.get("tgWebAppStartParam") || null;
        if (!refParam && (window as any).Telegram?.WebApp?.initDataUnsafe?.start_param) {
          refParam = (window as any).Telegram.WebApp.initDataUnsafe.start_param;
        }
      }

      fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initData: initDataString || undefined,
          sessionToken: savedSession || undefined,
          telegramId: tgUser?.id ? String(tgUser.id) : undefined,
          username: tgUser?.username || undefined,
          firstName: tgUser?.first_name || undefined,
          lastName: tgUser?.last_name || undefined,
          ref: refParam,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          setIsAuthenticating(false);
          if (!data.ok && data.requireTelegram) {
            setIsBrowserBlocked(true);
            try {
              localStorage.removeItem("cw_session");
            } catch { }
            return;
          }

          if (data.ok && data.user) {
            setIsBrowserBlocked(false);
            setUser(data.user);
            savePersistentData({
              user: data.user,
              referralStats: data.referralStats,
            });

            if (data.sessionToken) {
              setSessionToken(data.sessionToken);
              try {
                localStorage.setItem("cw_session", data.sessionToken);
              } catch { }
            }

            if (data.tasks && Array.isArray(data.tasks)) {
              const liveTasks = formatTasksList(data.tasks);
              setTasks(liveTasks);
              savePersistentData({ tasks: liveTasks });
            }

            if (data.countries && Array.isArray(data.countries)) {
              setCountries(data.countries);
            }

            if (data.guildMembers && Array.isArray(data.guildMembers)) {
              setGuildMembers(data.guildMembers);
            }

            if (data.globalLeaderboard && Array.isArray(data.globalLeaderboard)) {
              setGlobalLeaderboard(data.globalLeaderboard);
            }

            if (data.countryLeaderboard && Array.isArray(data.countryLeaderboard)) {
              setCountryLeaderboard(data.countryLeaderboard);
            }

            if (data.transactions && Array.isArray(data.transactions) && data.transactions.length > 0) {
              setTransactions((prev) => {
                const map = new Map();
                for (const tx of prev) map.set(tx.id, tx);
                for (const tx of data.transactions) map.set(tx.id, tx);
                return Array.from(map.values());
              });
            }

            if (data.withdrawals && Array.isArray(data.withdrawals)) {
              setWithdrawals(data.withdrawals);
            }

            if (data.nfts && Array.isArray(data.nfts)) {
              setNfts(data.nfts);
            }
            if (data.userNfts && Array.isArray(data.userNfts)) {
              setUserNfts(data.userNfts);
            }
            if (data.nftOwners && Array.isArray(data.nftOwners)) {
              setNftOwners(data.nftOwners);
            }

            if (data.checkin) {
              setCheckin((prev) => ({
                ...prev,
                streak: data.checkin.streak,
                completed_days: data.checkin.completed_days,
                checked_today: data.checkin.checked_today,
                reward_usdt: data.checkin.reward_usdt || 0.20,
                day7_reward_usdt: data.checkin.day7_reward_usdt || 2.00,
                reward_points: data.checkin.reward_points || 5,
              }));
            }

            if (data.referralStats) {
              setReferralStats(data.referralStats);
            }

            if (data.settings) {
              setSettings(data.settings);
            }

            if (data.requireMandatoryAccess && Array.isArray(data.missingMandatoryChannels) && data.missingMandatoryChannels.length > 0) {
              setMandatoryChannelsModal({
                isOpen: true,
                mode: "app_access",
                loading: false,
                channels: data.missingMandatoryChannels,
              });
            } else if (Array.isArray(data.newlyRewardedMandatory) && data.newlyRewardedMandatory.length > 0) {
              const totalUsdt = data.newlyRewardedMandatory.reduce((acc: number, c: any) => acc + (Number(c.reward_usdt) || 0), 0);
              const totalPts = data.newlyRewardedMandatory.reduce((acc: number, c: any) => acc + (Number(c.reward_points) || 0), 0);
              if (totalUsdt > 0 || totalPts > 0) {
                setAlertModal({
                  isOpen: true,
                  icon: "🎉",
                  title: "Channel Reward Added!",
                  message: `Verified ${data.newlyRewardedMandatory.length} mandatory channel${data.newlyRewardedMandatory.length > 1 ? "s" : ""}! +${totalUsdt.toFixed(2)} USDT${totalPts > 0 ? ` & +${totalPts} pts` : ""} has been added to your wallet.`,
                });
              }
            }
          }
        })
        .catch(() => { });
    } catch { }
  }, []);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string, type: "ok" | "err" | "" = "") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const triggerConfetti = useCallback((x?: number, y?: number) => {
    setConfettiState({ active: true, x, y });
  }, []);

  const toggleHideBalance = useCallback(() => {
    setIsBalanceHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cw_hide", next ? "1" : "0");
      } catch { }
      return next;
    });
  }, []);

  const refreshAll = useCallback(() => {
    showToast("Refreshing...", "ok");
    let storedSession: string | null = null;
    try {
      storedSession = localStorage.getItem("cw_session");
    } catch { }

    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    const initDataString = tg?.initData || "";

    fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        initData: initDataString || undefined,
        sessionToken: storedSession || undefined,
        telegramId: user.telegram_id ? String(user.telegram_id) : undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!data.ok && data.requireTelegram) {
          setIsBrowserBlocked(true);
          return;
        }

        if (data.ok) {
          setIsBrowserBlocked(false);
          if (data.sessionToken) {
            setSessionToken(data.sessionToken);
            try {
              localStorage.setItem("cw_session", data.sessionToken);
            } catch { }
          }
          if (data.user) setUser(data.user);
          if (data.referralStats) setReferralStats(data.referralStats);
          if (data.globalLeaderboard) setGlobalLeaderboard(data.globalLeaderboard);
          if (data.countryLeaderboard) setCountryLeaderboard(data.countryLeaderboard);
          if (data.transactions && Array.isArray(data.transactions)) {
            setTransactions(data.transactions);
          }
          if (data.tasks && Array.isArray(data.tasks)) {
            const liveTasks = formatTasksList(data.tasks);
            setTasks(liveTasks);
            savePersistentData({ tasks: liveTasks, user: data.user, referralStats: data.referralStats });
          }
          if (data.withdrawals && Array.isArray(data.withdrawals)) {
            setWithdrawals(data.withdrawals);
          }
          if (data.countries) setCountries(data.countries);
          if (data.guildMembers) setGuildMembers(data.guildMembers);
          if (data.requireMandatoryAccess && Array.isArray(data.missingMandatoryChannels) && data.missingMandatoryChannels.length > 0) {
            setMandatoryChannelsModal({
              isOpen: true,
              mode: "app_access",
              loading: false,
              channels: data.missingMandatoryChannels,
            });
          }
          showToast("Refreshed", "ok");
        }
      })
      .catch(() => {
        showToast("Refreshed", "ok");
      });
  }, [showToast, savePersistentData, user.telegram_id]);

  const verifyMandatoryAccess = useCallback(async () => {
    setMandatoryChannelsModal((prev) => ({ ...prev, loading: true }));
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    const initDataString = tg?.initData || "";
    try {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_mandatory_access",
          sessionToken: sessionToken || undefined,
          initData: initDataString || undefined,
          telegramId: user.telegram_id ? String(user.telegram_id) : undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (data.requireMandatoryAccess && Array.isArray(data.missingMandatoryChannels)) {
          setMandatoryChannelsModal({
            isOpen: true,
            mode: "app_access",
            loading: false,
            channels: data.missingMandatoryChannels,
          });
          showToast(data.error || "Please join all mandatory channels first", "err");
        } else {
          setMandatoryChannelsModal((prev) => ({ ...prev, loading: false }));
          showToast(data.error || "Verification failed", "err");
        }
        return;
      }

      setMandatoryChannelsModal({ isOpen: false, mode: "app_access", loading: false, channels: [] });
      if (data.user) setUser(data.user);
      if (data.tasks && Array.isArray(data.tasks)) {
        const liveTasks = formatTasksList(data.tasks);
        setTasks(liveTasks);
        savePersistentData({ tasks: liveTasks, user: data.user, referralStats: data.referralStats });
      }
      if (data.transactions && Array.isArray(data.transactions)) setTransactions(data.transactions);
      if (data.referralStats) setReferralStats(data.referralStats);
      if (data.countries) setCountries(data.countries);
      if (data.guildMembers) setGuildMembers(data.guildMembers);
      if (data.globalLeaderboard) setGlobalLeaderboard(data.globalLeaderboard);
      if (data.countryLeaderboard) setCountryLeaderboard(data.countryLeaderboard);

      if (Array.isArray(data.newlyRewardedMandatory) && data.newlyRewardedMandatory.length > 0) {
        const totalUsdt = data.newlyRewardedMandatory.reduce((acc: number, c: any) => acc + (Number(c.reward_usdt) || 0), 0);
        const totalPts = data.newlyRewardedMandatory.reduce((acc: number, c: any) => acc + (Number(c.reward_points) || 0), 0);
        triggerConfetti();
        setAlertModal({
          isOpen: true,
          icon: "🎉",
          title: "Welcome & Reward Added!",
          message: `You joined all mandatory channels! +${totalUsdt.toFixed(2)} USDT${totalPts > 0 ? ` & +${totalPts} pts` : ""} has been added to your wallet.`,
        });
      } else {
        showToast("Access restored! Welcome back.", "ok");
      }
    } catch {
      setMandatoryChannelsModal((prev) => ({ ...prev, loading: false }));
      showToast("Network error while verifying", "err");
    }
  }, [sessionToken, user.telegram_id, showToast, savePersistentData, triggerConfetti]);

  // Auto-sync when switching tabs, focusing window, or on 15s interval
  useEffect(() => {
    if (isBrowserBlocked) return;

    const syncData = () => {
      if (isBrowserBlocked) return;
      let storedSession: string | null = null;
      try {
        storedSession = localStorage.getItem("cw_session");
      } catch { }

      const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
      const initDataString = tg?.initData || "";

      fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initData: initDataString || undefined,
          sessionToken: storedSession || undefined,
          telegramId: user.telegram_id ? String(user.telegram_id) : undefined,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (!data.ok && data.requireTelegram) {
            setIsBrowserBlocked(true);
            try {
              localStorage.removeItem("cw_session");
            } catch { }
            return;
          }

          if (data.ok) {
            setIsBrowserBlocked(false);
            if (data.sessionToken) {
              setSessionToken(data.sessionToken);
              try {
                localStorage.setItem("cw_session", data.sessionToken);
              } catch { }
            }
            if (data.user) setUser(data.user);
            if (data.referralStats) setReferralStats(data.referralStats);
            if (data.globalLeaderboard) setGlobalLeaderboard(data.globalLeaderboard);
            if (data.countryLeaderboard) setCountryLeaderboard(data.countryLeaderboard);
            if (data.transactions && Array.isArray(data.transactions)) {
              setTransactions(data.transactions);
            }
            if (data.tasks && Array.isArray(data.tasks)) {
              const liveTasks = formatTasksList(data.tasks);
              let pendingIds: number[] = [];
              let reviewMap: Record<string, { username: string; finishAt: number }> = {};
              try {
                pendingIds = JSON.parse(localStorage.getItem("cw_pending_social_tasks") || "[]");
                reviewMap = JSON.parse(localStorage.getItem("cw_social_review_tasks") || "{}");
              } catch { }
              const merged = liveTasks.map((t) => {
                if (t.mode !== "social_verify" || t.state === "done") return t;
                if (reviewMap[String(t.id)]) return { ...t, state: "review" as TaskState };
                if (pendingIds.includes(t.id)) return { ...t, state: "pending" as TaskState };
                return t;
              });
              setTasks(merged);
            }
            savePersistentData({
              user: data.user,
              referralStats: data.referralStats,
              globalLeaderboard: data.globalLeaderboard,
              countryLeaderboard: data.countryLeaderboard,
            });
          }
        })
        .catch(() => { });
    };

    syncData();

    const onFocus = () => syncData();
    window.addEventListener("focus", onFocus);
    const interval = setInterval(syncData, 15000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [currentTab, user.telegram_id, isBrowserBlocked, savePersistentData]);

  // 3. Daily Checkin Claim (Strictly once per day, awards dynamic streak USDT + points)
  const claimCheckin = useCallback(
    async (e?: React.MouseEvent<HTMLButtonElement>) => {
      if (checkin.checked_today) {
        showToast("Already checked in today. Please return tomorrow!", "err");
        return;
      }

      let x = typeof window !== "undefined" ? window.innerWidth / 2 : 200;
      let y = typeof window !== "undefined" ? window.innerHeight / 2 : 300;
      if (e?.currentTarget) {
        const rect = e.currentTarget.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }

      const nextDays = (checkin.completed_days % 7) + 1;
      const isDay7 = nextDays === 7;
      const dailyReward = checkin.reward_usdt || 0.20;
      const extraStreakBonus = isDay7 ? (checkin.day7_reward_usdt !== undefined ? checkin.day7_reward_usdt : 2.00) : 0;
      const totalRewardAmount = Number((dailyReward + extraStreakBonus).toFixed(2));
      const rewardPoints = checkin.reward_points || 5;

      try {
        const res = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "checkin",
            userId: user.id,
            telegramId: user.telegram_id,
            sessionToken,
            data: { rewardUsdt: totalRewardAmount, rewardPoints },
          }),
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          if (data.requireMandatoryChannels || data.requireMandatoryChannel) {
            // Update tasks so left channels immediately unlock back from 'done' to 'available'
            if (data.tasks) {
              const liveTasks = formatTasksList(data.tasks);
              setTasks(liveTasks);
              savePersistentData({ tasks: liveTasks });
            }
            // Show interactive modal listing all missing channels with direct join links
            setMandatoryChannelsModal({
              isOpen: true,
              mode: "checkin",
              loading: false,
              channels: data.missingChannels || (data.mandatoryUrl ? [{
                id: data.mandatoryTaskId || 107,
                title: data.mandatoryTitle || "Official Channel",
                url: data.mandatoryUrl,
                joinUrl: data.mandatoryUrl.startsWith("@") ? `https://t.me/${data.mandatoryUrl.replace("@", "")}` : data.mandatoryUrl,
              }] : []),
            });
          } else {
            showToast(data.error || "Failed to claim check-in", "err");
          }
          return;
        }

        // Successfully claimed & verified in mandatory channels
        setMandatoryChannelsModal({ isOpen: false, mode: "checkin", loading: false, channels: [] });
        if (data.tasks) {
          const liveTasks = formatTasksList(data.tasks);
          setTasks(liveTasks);
          savePersistentData({ tasks: liveTasks });
        }
        if (data.countries) setCountries(data.countries);
        if (data.guildMembers) setGuildMembers(data.guildMembers);

        const newUser: User = data.user || {
          ...user,
          balance_usdt: Number((user.balance_usdt + totalRewardAmount).toFixed(2)),
          country: user.country
            ? { ...user.country, points: user.country.points + rewardPoints }
            : null,
        };

        const newCheckin: DailyCheckin = {
          ...checkin,
          checked_today: true,
          completed_days: data.result?.nextDays || nextDays,
          streak: data.result?.nextStreak || (checkin.streak + 1),
          reward_points: rewardPoints,
        };

        const txList: Transaction[] = [
          {
            id: `tx-${Date.now()}`,
            type: "checkin_reward",
            amount_usdt: dailyReward,
            description: `Day ${nextDays} Daily Check-in`,
            created_at: new Date().toISOString(),
          },
        ];

        if (isDay7 && extraStreakBonus > 0) {
          txList.unshift({
            id: `tx-${Date.now() + 1}`,
            type: "checkin_reward",
            amount_usdt: extraStreakBonus,
            description: `🔥 7-Day Streak Completion Extra Bonus`,
            created_at: new Date().toISOString(),
          });
        }

        const newTransactions = data.transactions && Array.isArray(data.transactions)
          ? data.transactions
          : [...txList, ...transactions];

        setUser(newUser);
        setCheckin(newCheckin);
        setTransactions(newTransactions);
        if (data.referralStats) setReferralStats(data.referralStats);
        if (data.globalLeaderboard) setGlobalLeaderboard(data.globalLeaderboard);
        if (data.countryLeaderboard) setCountryLeaderboard(data.countryLeaderboard);

        savePersistentData({
          user: newUser,
          checkin: newCheckin,
          transactions: newTransactions,
          referralStats: data.referralStats,
          globalLeaderboard: data.globalLeaderboard,
          countryLeaderboard: data.countryLeaderboard,
        });

        triggerConfetti(x, y);
        if (isDay7) {
          showToast(`🎉 7-Day Streak Complete! +$${dailyReward.toFixed(2)} Daily + $${extraStreakBonus.toFixed(2)} Extra Bonus!`, "ok");
        } else {
          showToast(`+${fmtU(dailyReward)} USDT & +${rewardPoints} pts earned!`, "ok");
        }
      } catch (err: any) {
        showToast("Network error verifying check-in", "err");
      }
    },
    [checkin, user, transactions, sessionToken, savePersistentData, triggerConfetti, showToast, setAlertModal, setCurrentTab]
  );

  // 4. Task Action Handler (Awards reward + 5 points per task completion)
  const handleTaskAction = useCallback(
    (task: Task, e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const rewardPoints = 5; // Exactly 5 points for every task

      if (task.mode === "ad" || task.mode === "popup") {
        if (isAdPlaying || adLockRef.current) {
          showToast("Please wait for the current ad to finish & reward first.", "");
          return;
        }
        if (visitingTasks[task.id] && visitingTasks[task.id] > 0) {
          showToast(`Please wait ${visitingTasks[task.id]}s before starting the next ad.`, "");
          return;
        }
        if (task.state === "cooldown" && task.reset_in) {
          showToast("3 ads per 3-hour limit reached! Next ads unlock soon.", "err");
          return;
        }

        adLockRef.current = true;
        setIsAdPlaying(true);
        showToast(task.mode === "popup" ? "Opening sponsor offer (wait 5s)..." : "Opening sponsored video ad...", "");

        fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start_ad_task",
            userId: user.id,
            telegramId: user.telegram_id,
            sessionToken,
            data: { taskId: task.id },
          }),
        })
          .then((r) => r.json())
          .then((startRes) => {
            if (!startRes.ok || !startRes.adToken) {
              adLockRef.current = false;
              setIsAdPlaying(false);
              showToast(startRes.error || "Please wait before starting the next ad.", "err");
              return;
            }

            const adToken = startRes.adToken;
            const playPromise =
              task.mode === "popup"
                ? playMonetagPopup()
                : task.id === 103
                ? playMonetagInApp()
                : playMonetagAd(MONETAG_ZONE);

            return playPromise
              .then((completed) => {
                if (!completed) {
                  adLockRef.current = false;
                  setIsAdPlaying(false);
                  showToast("Ad/offer was not completed — finish it to earn.", "err");
                  return;
                }

                // Call server to award verified ad task with signed adToken
                return fetch("/api/action", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "task",
                    userId: user.id,
                    telegramId: user.telegram_id,
                    sessionToken,
                    data: {
                      taskId: task.id,
                      isAd: true,
                      adToken,
                    },
                  }),
                })
                  .then((r) => r.json())
                  .then((res) => {
                    if (res.ok) {
                      const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
                      if (res.user) setUser(res.user);
                      if (res.tasks) setTasks(liveTasks);
                      if (res.transactions) setTransactions(res.transactions);
                      if (res.countries) setCountries(res.countries);
                      if (res.guildMembers) setGuildMembers(res.guildMembers);

                      savePersistentData({
                        user: res.user,
                        tasks: liveTasks,
                        transactions: res.transactions,
                      });

                      triggerConfetti(x, y);
                      showToast(`+${fmtU(task.reward_usdt)} USDT & +5 pts earned!`, "ok");

                      // Start 7-second cooldown on button if more ads remain in this 3h window
                      const updatedSelf = liveTasks.find((lt) => lt.id === task.id);
                      if (updatedSelf && updatedSelf.state !== "cooldown") {
                        let rem = 7;
                        setVisitingTasks((prev) => ({ ...prev, [task.id]: rem }));
                        const cdTimer = setInterval(() => {
                          rem -= 1;
                          if (rem > 0) {
                            setVisitingTasks((prev) => ({ ...prev, [task.id]: rem }));
                          } else {
                            clearInterval(cdTimer);
                            setVisitingTasks((prev) => {
                              const next = { ...prev };
                              delete next[task.id];
                              return next;
                            });
                          }
                        }, 1000);
                      }
                    } else {
                      showToast(res.error || "Failed to reward ad.", "err");
                    }
                  })
                  .catch(() => {
                    showToast("Network error rewarding ad.", "err");
                  })
                  .finally(() => {
                    adLockRef.current = false;
                    setIsAdPlaying(false);
                  });
              })
              .catch(() => {
                adLockRef.current = false;
                setIsAdPlaying(false);
                showToast("Failed to load ad. Please try again.", "err");
              });
          })
          .catch(() => {
            adLockRef.current = false;
            setIsAdPlaying(false);
            showToast("Network error starting ad.", "err");
          });

        return;
      }

      if (task.mode === "join") {
        if (task.state === "pending") {
          showToast("Verifying channel membership...", "");
          fetch("/api/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "verify_telegram_join",
              userId: user.id,
              telegramId: user.telegram_id,
              sessionToken,
              data: {
                taskId: task.id,
                channel: task.url,
              },
            }),
          })
            .then((r) => r.json())
            .then((res) => {
              if (!res.ok) {
                showToast(res.error || "You haven't joined this channel yet! Please join first.", "err");
                return;
              }

              if (res.user) setUser(res.user);
              const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
              if (res.tasks) setTasks(liveTasks);
              if (res.transactions) setTransactions(res.transactions);
              if (res.countries) setCountries(res.countries);
              if (res.guildMembers) setGuildMembers(res.guildMembers);
              if (res.referralStats) setReferralStats(res.referralStats);
              if (res.globalLeaderboard) setGlobalLeaderboard(res.globalLeaderboard);
              if (res.countryLeaderboard) setCountryLeaderboard(res.countryLeaderboard);

              savePersistentData({
                user: res.user,
                tasks: liveTasks,
                transactions: res.transactions,
                referralStats: res.referralStats,
                globalLeaderboard: res.globalLeaderboard,
                countryLeaderboard: res.countryLeaderboard,
              });

              triggerConfetti(x, y);
              showToast(`+${fmtU(task.reward_usdt)} USDT & +${task.reward_points || 5} pts earned!`, "ok");
            })
            .catch(() => {
              showToast("Error checking membership. Please try again.", "err");
            });
        } else {
          // First tap: Open the Telegram link
          const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
          let targetUrl = task.url || "";
          if (targetUrl.startsWith("@")) {
            targetUrl = `https://t.me/${targetUrl.substring(1)}`;
          }
          if (tg?.openTelegramLink && targetUrl.includes("t.me/")) {
            tg.openTelegramLink(targetUrl);
          } else if (tg?.openLink && targetUrl.startsWith("http")) {
            tg.openLink(targetUrl);
          } else if (targetUrl && typeof window !== "undefined") {
            window.open(targetUrl, "_blank");
          }

          const updatedTasks: Task[] = tasks.map((t) =>
            t.id === task.id ? { ...t, state: "pending" as TaskState } : t
          );
          setTasks(updatedTasks);
          savePersistentData({ tasks: updatedTasks });
          showToast("Join the channel, then tap Verify", "");
        }
        return;
      }

      if (task.mode === "guild" || task.id === 104) {
        if (task.state === "done") {
          showToast("Country Guild reward already claimed!", "ok");
          return;
        }

        // If user hasn't joined any country yet, redirect them to Country page
        if (!user.country) {
          setCurrentTab("country");
          setIsJoinModalOpen(true);
          showToast("Please select and join your country guild to unlock +0.50 USDT!", "");
          return;
        }

        // User is already a member of a country! Claim reward from server
        showToast("Claiming guild reward...", "");
        fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "task",
            userId: user.id,
            telegramId: user.telegram_id,
            sessionToken,
            data: {
              taskId: task.id,
            },
          }),
        })
          .then((r) => r.json())
          .then((res) => {
            if (res.ok) {
              if (res.user) setUser(res.user);
              const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
              if (res.tasks) setTasks(liveTasks);
              if (res.transactions) setTransactions(res.transactions);
              if (res.countries) setCountries(res.countries);
              if (res.guildMembers) setGuildMembers(res.guildMembers);
              if (res.referralStats) setReferralStats(res.referralStats);
              if (res.globalLeaderboard) setGlobalLeaderboard(res.globalLeaderboard);
              if (res.countryLeaderboard) setCountryLeaderboard(res.countryLeaderboard);

              savePersistentData({
                user: res.user,
                tasks: liveTasks,
                transactions: res.transactions,
                referralStats: res.referralStats,
                globalLeaderboard: res.globalLeaderboard,
                countryLeaderboard: res.countryLeaderboard,
              });

              triggerConfetti(x, y);
              showToast(`🎉 Country Guild Reward Claimed! +${fmtU(task.reward_usdt || 0.50)} USDT & +${task.reward_points || 5} pts!`, "ok");
            } else {
              showToast(res.error || "Failed to claim reward.", "err");
            }
          })
          .catch(() => {
            showToast("Network error claiming reward.", "err");
          });

        return;
      }

      if (task.mode === "social_verify") {
        if (task.state === "done") {
          showToast("Task reward already claimed!", "ok");
          return;
        }
        if (task.state === "pending") {
          setSocialVerifyTask(task);
          return;
        }
        // First tap: Open the social URL (Instagram / X / etc.)
        if (task.url && typeof window !== "undefined") {
          const tg = (window as any).Telegram?.WebApp;
          if (tg?.openTelegramLink && task.url.includes("t.me/")) {
            tg.openTelegramLink(task.url);
          } else if (tg?.openLink && task.url.startsWith("http")) {
            tg.openLink(task.url);
          } else {
            window.open(task.url, "_blank");
          }
        }
        try {
          const prevIds: number[] = JSON.parse(localStorage.getItem("cw_pending_social_tasks") || "[]");
          if (!prevIds.includes(task.id)) {
            localStorage.setItem("cw_pending_social_tasks", JSON.stringify([...prevIds, task.id]));
          }
        } catch { }
        const updatedTasks: Task[] = tasks.map((t) =>
          t.id === task.id ? { ...t, state: "pending" as TaskState } : t
        );
        setTasks(updatedTasks);
        savePersistentData({ tasks: updatedTasks });
        showToast("Complete the social task, then tap Verify!", "");
        return;
      }

      if (task.mode === "link") {
        if (task.state === "done") {
          showToast("Task reward already claimed!", "ok");
          return;
        }
        if (visitingTasks[task.id] !== undefined) return;

        // 1. Open the target link
        if (task.url && typeof window !== "undefined") {
          const tg = (window as any).Telegram?.WebApp;
          if (tg?.openTelegramLink && task.url.includes("t.me/")) {
            tg.openTelegramLink(task.url);
          } else if (tg?.openLink && task.url.startsWith("http")) {
            tg.openLink(task.url);
          } else {
            window.open(task.url, "_blank");
          }
        }

        // 2. Start 3-second countdown (wait 2-3 sec, then give reward)
        const DURATION = 3;
        setVisitingTasks((prev) => ({ ...prev, [task.id]: DURATION }));
        showToast("Visiting link... verifying in 3 sec", "");

        let remaining = DURATION;
        const timer = setInterval(() => {
          remaining -= 1;
          if (remaining > 0) {
            setVisitingTasks((prev) => ({ ...prev, [task.id]: remaining }));
          } else {
            clearInterval(timer);
            setVisitingTasks((prev) => {
              const next = { ...prev };
              delete next[task.id];
              return next;
            });

            // Call server to award verified task
            fetch("/api/action", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "task",
                userId: user.id,
                telegramId: user.telegram_id,
                sessionToken,
                data: {
                  taskId: task.id,
                },
              }),
            })
              .then((r) => r.json())
              .then((res) => {
                if (res.ok) {
                  const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
                  if (res.user) setUser(res.user);
                  if (res.tasks) setTasks(liveTasks);
                  if (res.transactions) setTransactions(res.transactions);
                  if (res.countries) setCountries(res.countries);
                  if (res.guildMembers) setGuildMembers(res.guildMembers);

                  savePersistentData({
                    user: res.user,
                    tasks: liveTasks,
                    transactions: res.transactions,
                  });

                  triggerConfetti(x, y);
                  showToast(`🎉 +${fmtU(task.reward_usdt)} USDT & +${task.reward_points || 5} pts claimed!`, "ok");
                } else {
                  showToast(res.error || "Failed to claim task reward.", "err");
                }
              })
              .catch(() => {
                showToast("Network error completing task.", "err");
              });
          }
        }, 1000);

        return;
      }

      if (task.mode === "referral") {
        setCurrentTab("refer");
        return;
      }

      // Default fallback task completion
      const updatedTasks: Task[] = tasks.map((t) => (t.id === task.id ? { ...t, state: "done" as TaskState } : t));
      const newUser: User = {
        ...user,
        balance_usdt: Number((user.balance_usdt + task.reward_usdt).toFixed(2)),
        country: user.country
          ? { ...user.country, points: user.country.points + rewardPoints }
          : null,
      };
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        type: "task_reward",
        amount_usdt: task.reward_usdt,
        description: task.title,
        created_at: new Date().toISOString(),
      };
      const newTransactions = [newTx, ...transactions];

      setTasks(updatedTasks);
      setUser(newUser);
      setTransactions(newTransactions);

      savePersistentData({
        tasks: updatedTasks,
        user: newUser,
        transactions: newTransactions,
      });

      triggerConfetti(x, y);
      showToast(`+${fmtU(task.reward_usdt)} USDT & +5 pts earned!`, "ok");
    },
    [tasks, user, transactions, sessionToken, visitingTasks, savePersistentData, triggerConfetti, showToast]
  );

  // 5. Country Guild Joining (starts at 0 extra demo points)
  const openJoinCountryModal = useCallback((country: Country) => {
    setJoiningCountry(country);
    setIsJoinModalOpen(true);
  }, []);

  const confirmJoinCountry = useCallback(
    (country: Country) => {
      setIsJoinLoading(true);

      fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join_country",
          userId: user.id,
          telegramId: user.telegram_id,
          sessionToken,
          data: { code: country.code, name: country.name },
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          setIsJoinLoading(false);
          setIsJoinModalOpen(false);

          if (res.ok) {
            const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
            if (res.user) setUser(res.user);
            if (res.countries) setCountries(res.countries);
            if (res.guildMembers) setGuildMembers(res.guildMembers);
            if (res.tasks) setTasks(liveTasks);
            if (res.transactions) setTransactions(res.transactions);
            if (res.referralStats) setReferralStats(res.referralStats);
            if (res.globalLeaderboard) setGlobalLeaderboard(res.globalLeaderboard);
            if (res.countryLeaderboard) setCountryLeaderboard(res.countryLeaderboard);

            savePersistentData({
              user: res.user,
              countries: res.countries,
              tasks: liveTasks,
              transactions: res.transactions,
              referralStats: res.referralStats,
              globalLeaderboard: res.globalLeaderboard,
              countryLeaderboard: res.countryLeaderboard,
            });

            triggerConfetti();
            showToast(`Welcome to ${country.name}! 🎉 Go to Tasks to claim your +0.50 USDT Guild Reward!`, "ok");
          } else {
            showToast(res.error || "Failed to join country.", "err");
          }
        })
        .catch(() => {
          setIsJoinLoading(false);
          showToast("Network error joining country.", "err");
        });
    },
    [user, sessionToken, savePersistentData, triggerConfetti, showToast]
  );

  // 6. Referral Sharing with Official Bot URL
  const handleCopyReferralLink = useCallback(async () => {
    const link = user.referral_link || (user.telegram_id ? `https://t.me/ChristmasWalletBot?start=ref_${user.telegram_id}` : "https://t.me/ChristmasWalletBot");
    await copyText(link);
    showToast("Referral link copied!", "ok");
  }, [user.referral_link, user.telegram_id, showToast]);

  const handleShareTelegram = useCallback(() => {
    const link = user.referral_link || (user.telegram_id ? `https://t.me/ChristmasWalletBot?start=ref_${user.telegram_id}` : "https://t.me/ChristmasWalletBot");
    const text = "Join CHRISTMAS WALLET, pick your country and earn USDT! 👑";
    const url = `https://t.me/share/url?url=${encodeURIComponent(
      link
    )}&text=${encodeURIComponent(text)}`;
    if (typeof window !== "undefined") {
      window.open(url, "_blank");
    }
  }, [user.referral_link, user.telegram_id]);

  const handleNativeShare = useCallback(() => {
    const link = user.referral_link || (user.telegram_id ? `https://t.me/ChristmasWalletBot?start=ref_${user.telegram_id}` : "https://t.me/ChristmasWalletBot");
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator
        .share({
          title: "CHRISTMAS WALLET",
          url: link,
        })
        .catch(() => handleShareTelegram());
    } else {
      handleShareTelegram();
    }
  }, [user.referral_link, user.telegram_id, handleShareTelegram]);

  // 7. Withdrawal Review & Submit (Recorded in database)
  const handleRequestWithdraw = useCallback(
    (address: string, amount: number, fee: number, feeTxHash?: string | null, feeNetwork?: string | null) => {
      const receiveAmt = fee > 0 ? amount : Math.max(0, Number((amount - fee).toFixed(2)));
      setWithdrawReview({
        isOpen: true,
        address,
        amount,
        fee,
        receiveAmount: receiveAmt,
        feeTxHash: feeTxHash || null,
        feeNetwork: feeNetwork || null,
        loading: false,
      });
    },
    []
  );

  const handleConfirmWithdraw = useCallback(() => {
    setWithdrawReview((prev) => ({ ...prev, loading: true }));

    setTimeout(() => {
      const { amount, receiveAmount, address, feeTxHash, feeNetwork } = withdrawReview;

      const minWd = settings.min_withdraw || 15.0;
      if (amount < minWd) {
        setWithdrawReview((prev) => ({ ...prev, isOpen: false, loading: false }));
        showToast(`Minimum withdrawal is ${minWd.toFixed(2)} USDT`, "err");
        return;
      }

      // Sync directly to SQLite database
      fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "withdraw",
          userId: user.id,
          telegramId: user.telegram_id,
          sessionToken,
          data: { wallet: address, feeTxHash, feeNetwork },
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.ok) {
            const updatedUser = res.user || { ...user, balance_usdt: 0 };
            const updatedWd = res.withdrawals || withdrawals;
            const updatedTx = res.transactions || transactions;

            setUser(updatedUser);
            setWithdrawals(updatedWd);
            setTransactions(updatedTx);

            savePersistentData({
              user: updatedUser,
              withdrawals: updatedWd,
              transactions: updatedTx,
            });

            setWithdrawReview((prev) => ({ ...prev, isOpen: false, loading: false }));
            triggerConfetti();

            setAlertModal({
              isOpen: true,
              icon: "⏳",
              title: "Withdrawal Submitted",
              message: `${fmtU(receiveAmount)} USDT payout request has been sent to Admin for verification and manual payout to your connected wallet.`,
            });
          } else {
            setWithdrawReview((prev) => ({ ...prev, isOpen: false, loading: false }));
            showToast(res.error || "Withdrawal failed", "err");
          }
        })
        .catch((err) => {
          setWithdrawReview((prev) => ({ ...prev, isOpen: false, loading: false }));
          showToast(err.message || "Network error", "err");
        });
    }, 500);
  }, [withdrawReview, settings.min_withdraw, user, withdrawals, transactions, sessionToken, savePersistentData, triggerConfetti, showToast]);

  const submitDirectWithdraw = useCallback(
    async (address: string, amount: number, fee: number, feeTxHash: string, feeNetwork: string) => {
      const receiveAmt = fee > 0 ? amount : Math.max(0, Number((amount - fee).toFixed(2)));
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "withdraw",
          userId: user.id,
          telegramId: user.telegram_id,
          sessionToken,
          data: { wallet: address, feeTxHash, feeNetwork },
        }),
      }).then((r) => r.json());

      if (!res.ok) {
        throw new Error(res.error || "Withdrawal failed");
      }

      const updatedUser = res.user || { ...user, balance_usdt: 0 };
      const updatedWd = res.withdrawals || withdrawals;
      const updatedTx = res.transactions || transactions;

      setUser(updatedUser);
      setWithdrawals(updatedWd);
      setTransactions(updatedTx);

      savePersistentData({
        user: updatedUser,
        withdrawals: updatedWd,
        transactions: updatedTx,
      });

      triggerConfetti();
      setAlertModal({
        isOpen: true,
        icon: "✅",
        title: "Fee Received & Withdrawal Submitted",
        message: `Your $${fmtU(fee)} fee was received for a successful transaction and your ${fmtU(receiveAmt)} USDT withdrawal is submitted! Due to heavy withdrawals, your withdrawal process may take 4 to 5 working days. Please wait patiently.`,
      });
    },
    [user, withdrawals, transactions, sessionToken, savePersistentData, triggerConfetti]
  );

  // 8. Wallet Connect & NFT Program Operations
  const saveWalletToBackend = useCallback(
    async (network: "ton" | "evm", address: string | null) => {
      if (!sessionToken && !user.telegram_id) return;
      try {
        const res = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "connect_wallet",
            userId: user.id,
            telegramId: user.telegram_id,
            sessionToken,
            data: { network, address },
          }),
        }).then((r) => r.json());
        if (res.ok && res.user) {
          setUser(res.user);
        }
      } catch { }
    },
    [user.id, user.telegram_id, sessionToken]
  );

  const createNftOrder = useCallback(
    async (nftId: number, currency: "TON" | "USDT", network: "ton" | "bsc", walletAddress: string) => {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_nft_order",
          userId: user.id,
          telegramId: user.telegram_id,
          sessionToken,
          data: { nftId, currency, network, walletAddress },
        }),
      }).then((r) => r.json());
      if (!res.ok) throw new Error(res.error || "Could not create NFT order");
      return res;
    },
    [user.id, user.telegram_id, sessionToken]
  );

  const confirmNftOrder = useCallback(
    async (orderId: string, txHash: string, walletAddress: string, network: "ton" | "bsc") => {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_nft_order",
          userId: user.id,
          telegramId: user.telegram_id,
          sessionToken,
          data: { orderId, txHash, walletAddress, network },
        }),
      }).then((r) => r.json());
      if (!res.ok) throw new Error(res.error || "Could not confirm NFT purchase");
      if (res.user) setUser(res.user);
      if (res.nfts) setNfts(res.nfts);
      if (res.userNfts) setUserNfts(res.userNfts);
      if (res.nftOwners) setNftOwners(res.nftOwners);
      triggerConfetti();
      showToast("NFT purchased successfully!", "ok");
      return res;
    },
    [user.id, user.telegram_id, sessionToken, triggerConfetti, showToast]
  );

  const completeSocialVerifyTask = useCallback(
    async (task: Task, socialUsername: string): Promise<boolean> => {
      try {
        const r = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "task",
            userId: user.id,
            telegramId: user.telegram_id,
            sessionToken,
            data: {
              taskId: task.id,
              socialUsername,
            },
          }),
        });
        const res = await r.json();
        if (!res.ok) {
          showToast(res.error || "Verification failed.", "err");
          return false;
        }
        try {
          const prevIds: number[] = JSON.parse(localStorage.getItem("cw_pending_social_tasks") || "[]");
          localStorage.setItem("cw_pending_social_tasks", JSON.stringify(prevIds.filter((id) => id !== task.id)));
          const reviewMap: Record<string, { username: string; finishAt: number }> = JSON.parse(localStorage.getItem("cw_social_review_tasks") || "{}");
          delete reviewMap[String(task.id)];
          localStorage.setItem("cw_social_review_tasks", JSON.stringify(reviewMap));
        } catch { }
        const liveTasks = res.tasks ? formatTasksList(res.tasks) : tasks;
        if (res.user) setUser(res.user);
        if (res.tasks) setTasks(liveTasks);
        if (res.transactions) setTransactions(res.transactions);
        if (res.countries) setCountries(res.countries);
        if (res.guildMembers) setGuildMembers(res.guildMembers);
        if (res.referralStats) setReferralStats(res.referralStats);
        if (res.globalLeaderboard) setGlobalLeaderboard(res.globalLeaderboard);
        if (res.countryLeaderboard) setCountryLeaderboard(res.countryLeaderboard);

        savePersistentData({
          user: res.user,
          tasks: liveTasks,
          transactions: res.transactions,
        });
        triggerConfetti(window.innerWidth / 2, window.innerHeight / 2);
        showToast(`Verified @${socialUsername}! +${fmtU(task.reward_usdt)} USDT earned!`, "ok");
        return true;
      } catch {
        showToast("Network error verifying task.", "err");
        return false;
      }
    },
    [user.id, user.telegram_id, sessionToken, tasks, savePersistentData, triggerConfetti, showToast]
  );

  const submitSocialVerifyReview = useCallback(
    (task: Task, socialUsername: string) => {
      const REVIEW_DELAY_MS = 22000;
      try {
        const prevIds: number[] = JSON.parse(localStorage.getItem("cw_pending_social_tasks") || "[]");
        localStorage.setItem("cw_pending_social_tasks", JSON.stringify(prevIds.filter((id) => id !== task.id)));
        const reviewMap: Record<string, { username: string; finishAt: number }> = JSON.parse(localStorage.getItem("cw_social_review_tasks") || "{}");
        reviewMap[String(task.id)] = { username: socialUsername, finishAt: Date.now() + REVIEW_DELAY_MS };
        localStorage.setItem("cw_social_review_tasks", JSON.stringify(reviewMap));
      } catch { }

      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, state: "review" as TaskState } : t))
      );
      showToast("Submitted for review! Reward will be credited shortly.", "");

      setTimeout(() => {
        completeSocialVerifyTask(task, socialUsername);
      }, REVIEW_DELAY_MS);
    },
    [completeSocialVerifyTask, showToast]
  );

  return {
    currentTab,
    setCurrentTab,
    user,
    settings,
    setSettings,
    categories,
    checkin,
    tasks,
    countries,
    guildMembers,
    transactions,
    withdrawals,
    referralStats,
    globalLeaderboard,
    countryLeaderboard,
    nfts,
    userNfts,
    nftOwners,
    isBalanceHidden,
    isAdPlaying,
    visitingTasks,
    toastMessage,
    confettiState,
    joiningCountry,
    isJoinModalOpen,
    isJoinLoading,
    withdrawReview,
    isTransactionsModalOpen,
    isWithdrawalsModalOpen,
    isBrowserBlocked,
    isAuthenticating,
    sessionToken,
    alertModal,
    mandatoryChannelsModal,
    setMandatoryChannelsModal,
    verifyMandatoryAccess,
    setConfettiState,
    setIsJoinModalOpen,
    setWithdrawReview,
    setIsTransactionsModalOpen,
    setIsWithdrawalsModalOpen,
    setAlertModal,
    showToast,
    triggerConfetti,
    toggleHideBalance,
    refreshAll,
    claimCheckin,
    handleTaskAction,
    socialVerifyTask,
    setSocialVerifyTask,
    completeSocialVerifyTask,
    submitSocialVerifyReview,
    openJoinCountryModal,
    confirmJoinCountry,
    handleCopyReferralLink,
    handleShareTelegram,
    handleNativeShare,
    handleRequestWithdraw,
    handleConfirmWithdraw,
    submitDirectWithdraw,
    saveWalletToBackend,
    createNftOrder,
    confirmNftOrder,
  };
}
