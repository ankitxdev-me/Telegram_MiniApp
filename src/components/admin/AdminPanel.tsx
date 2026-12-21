"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { User } from "@/types";

interface AdminPanelProps {
  user: User | null;
  sessionToken?: string | null;
  onClose: () => void;
  onSettingsUpdated?: (settings: any) => void;
}

const GUILD_MODERATORS = [
  "Elena",   // #1 Top Guild
  "Sofia",   // #2
  "Aria",    // #3
  "Maya",    // #4
  "Liam",    // #5
  "Chloe",   // #6
  "Zara",    // #7
  "Noah",    // #8
  "Nora",    // #9
  "Ethan",   // #10
  "Aanya",   // #11
  "Hana",    // #12
  "Lucas",   // #13
  "Isla",    // #14
  "Ananya",  // #15
];

function getModeratorForRank(rank?: number): string {
  const r = rank && rank > 0 ? rank : 1;
  return GUILD_MODERATORS[(r - 1) % GUILD_MODERATORS.length];
}

export function AdminPanel({ user, sessionToken, onClose, onSettingsUpdated }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<"stats" | "tasks" | "streak" | "settings" | "withdrawals" | "nfts" | "users" | "admins" | "promos" | "broadcast">("stats");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [withdrawalFilter, setWithdrawalFilter] = useState("all");
  const [usersList, setUsersList] = useState<any[]>([]);
  const [searchUser, setSearchUser] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Admins & Team Management State
  const [adminsList, setAdminsList] = useState<any[]>([]);
  const [promosList, setPromosList] = useState<any[]>([]);
  const [promoForm, setPromoForm] = useState({
    code: "",
    reward_usdt: "0.50",
    reward_points: "0",
    max_claims: "50",
  });
  const [isCreatingPromo, setIsCreatingPromo] = useState(false);
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [adminForm, setAdminForm] = useState({
    telegram_id: "",
    role: "admin",
    display_name: "",
  });
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState(false);

  // Daily Streak Settings State
  const [streakConfig, setStreakConfig] = useState({
    daily_reward_usdt: 0.20,
    day7_reward_usdt: 2.00,
    reward_points: 5,
  });
  const [isSavingStreak, setIsSavingStreak] = useState(false);

  // Global Dynamic System Settings (Welcome bonus, referral reward, min withdrawal, prize pool, withdrawal controls)
  const [systemSettings, setSystemSettings] = useState<any>({
    welcome_bonus_usdt: 2.00,
    referral_reward_usdt: 0.50,
    referral_reward_points: 0,
    min_withdraw: 15.00,
    withdraw_fee: 0.50,
    ton_withdraw_fee: 0.50,
    prize_pool_usdt: 50000.00,
    withdrawals_enabled: true,
    campaign_withdrawals_enabled: false,
    withdraw_window_ends_at: null as number | null,
    withdraw_paused_message: "",
    admin_ton_wallet: "",
    admin_evm_wallet: "",
    ton_price_usd: 5.00,
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [slotHoursInput, setSlotHoursInput] = useState<string>("10");

  // NFTs Management State
  const [nftsList, setNftsList] = useState<any[]>([]);
  const [nftOrders, setNftOrders] = useState<any[]>([]);
  const [isAddingNft, setIsAddingNft] = useState(false);
  const [editingNft, setEditingNft] = useState<any>(null);
  const [nftForm, setNftForm] = useState({
    title: "",
    description: "",
    image_url: "/assets/gift_box_3d.webp",
    price_ton: "0.5",
    price_usdt: "2.50",
    rarity: "Rare",
    max_supply: "100",
  });

  // New Task Form State
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [isCheckingBotAdmin, setIsCheckingBotAdmin] = useState(false);
  const [adminCheckResult, setAdminCheckResult] = useState<{ checked: boolean; ok: boolean; title?: string; error?: string } | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: "",
    category: "daily",
    reward_usdt: "0.20",
    reward_points: "5",
    mode: "link",
    url: "",
    description: "",
    is_mandatory: 0,
  });

  // Balance Adjustment State
  const [adjustModal, setAdjustModal] = useState<{ user: any; amount: string; points: string; reason: string } | null>(null);
  const [userDetailsModal, setUserDetailsModal] = useState<any | null>(null);
  const [isLoadingUserDetails, setIsLoadingUserDetails] = useState(false);
  const [userDetailsTab, setUserDetailsTab] = useState<"transactions" | "referrals" | "tasks" | "withdrawals" | "nfts">("transactions");

  // Approve Withdrawal Modal State
  const [approveModal, setApproveModal] = useState<{ withdrawal: any; txHash: string } | null>(null);
  const [editTxModal, setEditTxModal] = useState<{ id: string; currentTx: string } | null>(null);

  // Broadcast Message State
  const [broadcastText, setBroadcastText] = useState("");
  const [broadcastPhotoUrl, setBroadcastPhotoUrl] = useState("");
  const [broadcastRecipients, setBroadcastRecipients] = useState<number | null>(null);
  const [broadcastGuilds, setBroadcastGuilds] = useState<Array<{ code: string; name: string; rank: number; members: number; points: number }>>([]);
  const [broadcastTargetGuild, setBroadcastTargetGuild] = useState<string>("all");
  const [showModTemplateBuilder, setShowModTemplateBuilder] = useState(false);
  const [modTemplate, setModTemplate] = useState({
    modName: GUILD_MODERATORS[0],
    promoCode: "",
    rewardAmount: "0.50 USDT",
  });
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  // @mod Notifications & Guild Moderator Chat State
  const [modNotifications, setModNotifications] = useState<Array<{ id: number; country_code: string; country_name: string; sender_name: string; message: string; created_at: string }>>([]);
  const [modChatGuilds, setModChatGuilds] = useState<Array<{ code: string; name: string; members: number; points: number }>>([]);
  const [modChatOpen, setModChatOpen] = useState(false);
  const [modChatLoading, setModChatLoading] = useState(false);
  const [modChatData, setModChatData] = useState<{ country_code: string; country_name: string; rank: number; mod_name: string; messages: any[] } | null>(null);
  const [modChatInput, setModChatInput] = useState("");
  const [isSendingModReply, setIsSendingModReply] = useState(false);

  // Master Admin Core Security Gate State
  const [masterCodeInput, setMasterCodeInput] = useState("");
  const [isMasterUnlocked, setIsMasterUnlocked] = useState(false);
  const [isCheckingMasterLock, setIsCheckingMasterLock] = useState(true);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [masterCodeError, setMasterCodeError] = useState("");
  const [showCode, setShowCode] = useState(false);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const getHeaders = () => {
    const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
    const initDataString = tg?.initData || "";
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (sessionToken) headers["x-session-token"] = sessionToken;
    if (initDataString) headers["x-telegram-init-data"] = initDataString;
    try {
      const storedKey = localStorage.getItem("cw_admin_key") || localStorage.getItem("cw_master_admin_code");
      if (storedKey) headers["x-admin-key"] = storedKey;
    } catch {}
    return headers;
  };

  // Check stored Master Admin Code on initial mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("cw_admin_key") || localStorage.getItem("cw_master_admin_code");
      if (stored) {
        fetch("/api/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify_master_code", code: stored }),
        })
          .then((r) => r.json())
          .then((res) => {
            if (res.ok) {
              setIsMasterUnlocked(true);
            } else {
              localStorage.removeItem("cw_admin_key");
              localStorage.removeItem("cw_master_admin_code");
              setIsMasterUnlocked(false);
            }
          })
          .catch(() => setIsMasterUnlocked(false))
          .finally(() => setIsCheckingMasterLock(false));
      } else {
        setIsCheckingMasterLock(false);
        setIsMasterUnlocked(false);
      }
    } catch {
      setIsCheckingMasterLock(false);
      setIsMasterUnlocked(false);
    }
  }, []);

  // Handle Master Admin Code verification
  const handleVerifyMasterCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = masterCodeInput.trim();
    if (!clean) {
      setMasterCodeError("Please enter the Master Admin Code");
      return;
    }
    setIsVerifyingCode(true);
    setMasterCodeError("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_master_code", code: clean }),
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(data.error || "Invalid Master Admin Code. Access denied.");
      }
      localStorage.setItem("cw_admin_key", clean);
      localStorage.setItem("cw_master_admin_code", clean);
      setIsMasterUnlocked(true);
      showToast("Master Admin Core unlocked successfully!", "success");
      // Trigger initial data load
      setTimeout(() => fetchData(), 50);
    } catch (err: any) {
      setMasterCodeError(err.message || "Invalid Master Code");
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleLockPanel = () => {
    try {
      localStorage.removeItem("cw_admin_key");
      localStorage.removeItem("cw_master_admin_code");
    } catch {}
    setIsMasterUnlocked(false);
    setMasterCodeInput("");
    showToast("Admin Panel locked.", "success");
  };

  // Fetch Data according to activeTab
  const fetchData = async () => {
    if (!sessionToken && typeof window !== "undefined" && !(window as any).Telegram?.WebApp?.initData) {
      showToast("Admin session missing. Please re-launch inside Telegram.", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?tab=${activeTab}&status=${withdrawalFilter}&search=${encodeURIComponent(searchUser)}&token=${sessionToken || ""}`, {
        headers: getHeaders(),
      });
      const data = await res.json();

      if (!data.ok) {
        if (res.status === 401 && data.requiresMasterCode) {
          setIsMasterUnlocked(false);
          setMasterCodeError("Master Admin Code required to view admin data.");
          return;
        }
        throw new Error(data.error || "Failed to load admin data");
      }

      if (activeTab === "stats") {
        setStats(data.stats);
        if (data.stats?.streak_config) {
          setStreakConfig(data.stats.streak_config);
        }
        if (data.stats?.settings) {
          setSystemSettings(data.stats.settings);
        }
      }
      if (activeTab === "streak") {
        if (data.config) setStreakConfig(data.config);
      }
      if (activeTab === "settings") {
        if (data.settings) setSystemSettings(data.settings);
      }
      if (activeTab === "tasks") {
        setTasks(data.tasks || []);
        if (data.settings) setSystemSettings(data.settings);
      }
      if (activeTab === "withdrawals") setWithdrawals(data.withdrawals);
      if (activeTab === "nfts") {
        setNftsList(data.nfts || []);
        setNftOrders(data.orders || []);
      }
      if (activeTab === "users") setUsersList(data.users);
      // Always refresh @mod notifications in background so alerts show on any tab
      fetch(`/api/admin?tab=mod_notifications&token=${sessionToken || ""}`, { headers: getHeaders() })
        .then((r) => r.json())
        .then((mData) => {
          if (mData.ok) {
            setModNotifications(mData.notifications || []);
            setModChatGuilds(mData.guilds || []);
          }
        })
        .catch(() => {});
      if (activeTab === "admins") setAdminsList(data.admins || []);
      if (activeTab === "promos") setPromosList(data.promos || []);
      if (activeTab === "broadcast") {
        setBroadcastRecipients(data.totalUsers ?? 0);
        setBroadcastGuilds(data.guilds || []);
      }
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isMasterUnlocked) {
      fetchData();
    }
  }, [activeTab, withdrawalFilter, isMasterUnlocked]);

  // Check if our bot is Admin in target channel
  const handleCheckBotAdmin = async () => {
    if (!taskForm.url.trim()) {
      showToast("Please enter a channel link or username (@channel) first", "error");
      return;
    }
    setIsCheckingBotAdmin(true);
    setAdminCheckResult(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "check_channel_admin",
          channel: taskForm.url.trim(),
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setAdminCheckResult({ checked: true, ok: true, title: data.title });
        showToast(`Bot is verified as Administrator in ${data.title}!`, "success");
      } else {
        setAdminCheckResult({ checked: true, ok: false, error: data.error });
        showToast(data.error || "Bot is NOT an Administrator!", "error");
      }
    } catch (err: any) {
      setAdminCheckResult({ checked: true, ok: false, error: err.message });
      showToast(err.message, "error");
    } finally {
      setIsCheckingBotAdmin(false);
    }
  };

  // Handle Task Submit (Create or Update)
  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (taskForm.mode === "join") {
        if (!taskForm.url.trim()) {
          showToast("Channel or Group link is required for Join tasks", "error");
          return;
        }
        if (adminCheckResult && !adminCheckResult.ok) {
          showToast(adminCheckResult.error || "Cannot create task: Bot is not an Administrator in this channel!", "error");
          return;
        }
      } else if (taskForm.mode === "link") {
        if (!taskForm.url.trim()) {
          showToast("Target URL is required for Visit Link tasks", "error");
          return;
        }
      }

      const action = editingTask ? "update_task" : "create_task";
      const payload: any = {
        action,
        sessionToken: sessionToken || undefined,
        task: {
          ...taskForm,
          reward_usdt: parseFloat(String(taskForm.reward_usdt)) || 0,
          reward_points: parseInt(String(taskForm.reward_points)) || 0,
          is_mandatory: taskForm.mode === "join" ? (Number(taskForm.is_mandatory) === 1 ? 1 : 0) : 0,
        },
      };
      if (editingTask) payload.id = editingTask.id;

      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);

      showToast(editingTask ? "Task updated successfully!" : "Task created successfully!");
      setIsAddingTask(false);
      setEditingTask(null);
      setAdminCheckResult(null);
      setTaskForm({
        title: "",
        category: "daily",
        reward_usdt: "0.20",
        reward_points: "5",
        mode: "link",
        url: "",
        description: "",
        is_mandatory: 0,
      });
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle Toggle Task Active/Disabled
  const handleToggleTask = async (id: number, is_active: number) => {
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ action: "toggle_task", id, is_active, sessionToken: sessionToken || undefined }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast(is_active === 1 ? "Task enabled!" : "Task disabled!");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle Delete Task
  const handleDeleteTask = async (id: number) => {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ action: "delete_task", id, sessionToken: sessionToken || undefined }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast("Task deleted!");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle Withdrawal Action (Reject or Open Approve Modal)
  const handleWithdrawalAction = async (withdrawal: any, status: "approve" | "reject") => {
    if (status === "approve") {
      setApproveModal({ withdrawal, txHash: "" });
      return;
    }

    if (!confirm("Reject this withdrawal? The USDT will be refunded to the user's balance.")) return;

    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "withdrawal_action",
          id: withdrawal.id,
          status: "reject",
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast("Withdrawal rejected & refunded!");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Confirm Approval with TX Hash / Link
  const handleConfirmApproval = async () => {
    if (!approveModal) return;
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "withdrawal_action",
          id: approveModal.withdrawal.id,
          status: "approve",
          tx_hash: approveModal.txHash.trim() || undefined,
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast("Withdrawal approved & transaction link saved!");
      setApproveModal(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Update TX Link for completed withdrawal
  const handleUpdateTxLink = async () => {
    if (!editTxModal || !editTxModal.currentTx.trim()) return;
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "withdrawal_action",
          id: editTxModal.id,
          status: "update_tx",
          tx_hash: editTxModal.currentTx.trim(),
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast("Transaction link updated!");
      setEditTxModal(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle User Balance Adjustment
  const openGuildModChat = async (countryCode?: string) => {
    setModChatOpen(true);
    const target = countryCode || modChatData?.country_code || modNotifications[0]?.country_code || modChatGuilds[0]?.code || "in";
    setModChatLoading(true);
    try {
      const res = await fetch(`/api/admin?tab=guild_chat&countryCode=${encodeURIComponent(target)}&token=${sessionToken || ""}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to load guild chat");
      setModChatData(data.chat);
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setModChatLoading(false);
    }
  };

  const handleSendModReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!modChatData || !modChatInput.trim() || isSendingModReply) return;
    setIsSendingModReply(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "send_guild_mod_message",
          countryCode: modChatData.country_code,
          message: modChatInput.trim(),
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to send message");
      setModChatInput("");
      setModNotifications((prev) => prev.filter((n) => n.country_code.toLowerCase() !== modChatData.country_code.toLowerCase()));
      await openGuildModChat(modChatData.country_code);
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsSendingModReply(false);
    }
  };

  const handleAdjustBalance = async () => {
    if (!adjustModal) return;
    try {
      const amount = adjustModal.amount.trim() ? parseFloat(adjustModal.amount) : 0;
      const points = adjustModal.points.trim() ? parseInt(adjustModal.points, 10) : 0;
      if (isNaN(amount) || isNaN(points) || (amount === 0 && points === 0)) {
        throw new Error("Enter a valid non-zero USDT amount or points adjustment");
      }

      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "adjust_balance",
          user_id: adjustModal.user.id,
          amount,
          points,
          reason: adjustModal.reason || "Admin Adjustment",
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      const parts: string[] = [];
      if (amount !== 0) parts.push(`${amount > 0 ? "+" : ""}${amount} USDT`);
      if (points !== 0) parts.push(`${points > 0 ? "+" : ""}${points} pts`);
      showToast(`Updated: ${parts.join(" & ")}`);
      setAdjustModal(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle Telegram Broadcast
  const handleBroadcast = async () => {
    if (!broadcastText.trim()) return;
    const selectedGuild = broadcastTargetGuild !== "all"
      ? broadcastGuilds.find((g) => g.code === broadcastTargetGuild)
      : null;
    const confirmMsg = selectedGuild
      ? `Send this broadcast to ${selectedGuild.name} Guild (${selectedGuild.members} members)?`
      : "Send this broadcast message to all registered users via @ChristmasWalletBot?";
    if (!confirm(confirmMsg)) return;

    setIsBroadcasting(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "broadcast",
          message: broadcastText.trim(),
          photoUrl: broadcastPhotoUrl.trim() || undefined,
          countryCode: broadcastTargetGuild,
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      showToast(`📢 Delivered to ${data.sent} users (${data.failed} failed, ${data.total} total)`);
      setBroadcastText("");
      setBroadcastPhotoUrl("");
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleSaveStreakConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingStreak(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "update_streak_config",
          daily_reward_usdt: streakConfig.daily_reward_usdt,
          day7_reward_usdt: streakConfig.day7_reward_usdt,
          reward_points: streakConfig.reward_points,
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to update streak configuration");
      if (data.config) setStreakConfig(data.config);
      showToast("✓ Daily Streak settings saved! All users will receive the updated rewards.", "success");
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsSavingStreak(false);
    }
  };

  const handleSaveSystemSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await fetch(`/api/admin?token=${sessionToken || ""}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "update_settings",
          welcome_bonus_usdt: Number(systemSettings.welcome_bonus_usdt),
          referral_reward_usdt: Number(systemSettings.referral_reward_usdt),
          referral_reward_points: Number(systemSettings.referral_reward_points ?? 0),
          min_withdraw: Number(systemSettings.min_withdraw),
          withdraw_fee: Number(systemSettings.withdraw_fee),
          ton_withdraw_fee: Number(systemSettings.ton_withdraw_fee ?? systemSettings.withdraw_fee),
          prize_pool_usdt: Number(systemSettings.prize_pool_usdt),
          withdrawals_enabled: systemSettings.withdrawals_enabled !== false,
          campaign_withdrawals_enabled: Boolean(systemSettings.campaign_withdrawals_enabled),
          withdraw_window_ends_at: systemSettings.withdraw_window_ends_at ?? null,
          withdraw_paused_message: systemSettings.withdraw_paused_message ?? "",
          admin_ton_wallet: systemSettings.admin_ton_wallet || "",
          admin_evm_wallet: systemSettings.admin_evm_wallet || "",
          ton_price_usd: Number(systemSettings.ton_price_usd) || 5.0,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to update system settings");
      if (data.settings) {
        setSystemSettings(data.settings);
        if (onSettingsUpdated) onSettingsUpdated(data.settings);
      }
      showToast("✓ System Settings saved! Welcome bonus, referral rewards, minimum withdrawal, and bot messages updated live.", "success");
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleNftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const action = editingNft ? "update_nft" : "create_nft";
      const res = await fetch(`/api/admin?token=${sessionToken || ""}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action,
          id: editingNft?.id,
          title: nftForm.title,
          description: nftForm.description,
          image_url: nftForm.image_url,
          price_ton: Number(nftForm.price_ton),
          price_usdt: Number(nftForm.price_usdt),
          rarity: nftForm.rarity,
          max_supply: Number(nftForm.max_supply),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to save NFT");
      showToast(editingNft ? "NFT updated!" : "NFT created!", "success");
      setIsAddingNft(false);
      setEditingNft(null);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteNft = async (id: number) => {
    if (!confirm("Delete this NFT from marketplace?")) return;
    try {
      const res = await fetch(`/api/admin?token=${sessionToken || ""}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ action: "delete_nft", id }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to delete NFT");
      showToast("NFT deleted", "success");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  const handleToggleNftActive = async (nft: any) => {
    try {
      const res = await fetch(`/api/admin?token=${sessionToken || ""}`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "update_nft",
          id: nft.id,
          is_active: nft.is_active === 1 ? 0 : 1,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to toggle NFT");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  const handleInspectUser = async (userId: number) => {
    setIsLoadingUserDetails(true);
    setUserDetailsTab("transactions");
    try {
      const res = await fetch(`/api/admin?tab=user_details&userId=${userId}&token=${sessionToken || ""}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to load user details");
      setUserDetailsModal(data.details);
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsLoadingUserDetails(false);
    }
  };

  // Handle Add Admin Submit
  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminForm.telegram_id.trim()) {
      showToast("Please enter a valid numeric Telegram ID", "error");
      return;
    }
    setIsSubmittingAdmin(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "add_admin",
          targetTelegramId: adminForm.telegram_id.trim(),
          role: adminForm.role,
          displayName: adminForm.display_name.trim(),
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to add admin");
      showToast(data.message || "Admin added successfully!", "success");
      setAdminForm({ telegram_id: "", role: "admin", display_name: "" });
      setIsAddingAdmin(false);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setIsSubmittingAdmin(false);
    }
  };

  // Handle Update Admin Role
  const handleUpdateAdminRole = async (id: number, newRole: string) => {
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "update_admin_role",
          id,
          role: newRole,
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to update admin role");
      showToast(data.message || "Admin role updated!", "success");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Handle Delete / Revoke Admin
  const handleDeleteAdmin = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to revoke admin access for "${name}"?`)) return;
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "delete_admin",
          id,
          sessionToken: sessionToken || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Failed to revoke admin");
      showToast(data.message || "Admin revoked successfully", "success");
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  if (isCheckingMasterLock) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#0B0808] flex flex-col items-center justify-center text-white gap-3 font-sans">
        <div className="w-10 h-10 border-2 border-[#00D884] border-t-transparent rounded-full animate-spin" />
        <div className="text-xs font-bold text-[#A6B8AE]">Authenticating Master Security Core...</div>
      </div>
    );
  }

  if (!isMasterUnlocked) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#0B0808] flex flex-col items-center justify-center p-6 text-center font-sans overflow-y-auto">
        <div className="w-full max-w-sm p-6 rounded-3xl bg-gradient-to-b from-[#21100F] to-[#140807] border border-[#71302A] shadow-[0_10px_40px_rgba(215,25,32,0.25)] space-y-4 animate-fadeUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#D71920] to-[#51201B] border border-[#FF4D55] flex items-center justify-center text-3xl shadow-[0_0_20px_rgba(215,25,32,0.5)]">
            🛡️
          </div>

          <div>
            <h2 className="text-lg font-black text-white">Master Security Core</h2>
            <p className="text-xs text-[#A6B8AE] mt-1 leading-relaxed">
              Administrative permissions active for ID: <strong className="text-white">{user?.telegram_id}</strong>.<br />
              Enter the <span className="text-[#FFC247] font-bold">Master Admin Code</span> to unlock control panel operations.
            </p>
          </div>

          <form onSubmit={handleVerifyMasterCode} className="space-y-3 pt-2 text-left">
            <div>
              <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">
                Master Security Passcode / Key:
              </label>
              <div className="relative">
                <input
                  type={showCode ? "text" : "password"}
                  value={masterCodeInput}
                  onChange={(e) => {
                    setMasterCodeInput(e.target.value);
                    setMasterCodeError("");
                  }}
                  placeholder="Enter Master Code"
                  autoFocus
                  className="w-full px-3.5 py-3 rounded-xl bg-[#0B0808] border border-[#51201B] text-sm text-white focus:outline-none focus:border-[#00D884] font-mono tracking-wider pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCode(!showCode)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#A6B8AE] hover:text-white"
                >
                  {showCode ? "🙈" : "👁️"}
                </button>
              </div>
              {masterCodeError && (
                <div className="text-[11px] text-[#FF4D55] font-semibold mt-1.5 flex items-center gap-1">
                  <span>⚠️</span>
                  <span>{masterCodeError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isVerifyingCode || !masterCodeInput.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-black text-xs shadow-lg active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2 mt-4"
            >
              {isVerifyingCode ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#041A11] border-t-transparent rounded-full animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>🔓</span>
                  <span>Unlock Master Control Panel</span>
                </>
              )}
            </button>
          </form>

          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#301714] border border-[#71302A] text-xs font-bold text-[#A6B8AE] hover:text-white active:scale-98 flex items-center justify-center gap-1.5"
          >
            <span>✕</span>
            <span>Return to App</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] bg-[#0B0808] flex flex-col overflow-hidden text-white font-sans">
      {/* Toast Alert - Clean Top Right (No Bouncing Animations) */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[250] px-3.5 py-2 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 border transition-all duration-200 ${
            toast.type === "success"
              ? "bg-[#063B2A] border-[#00D884] text-[#00D884]"
              : "bg-[#421411] border-[#FF4D55] text-[#FF4D55]"
          }`}
        >
          <span>{toast.type === "success" ? "✓" : "⚠"}</span>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* User Activity Drill-Down Modal - Root Level: Always Centered on Screen */}
      {(userDetailsModal || isLoadingUserDetails) && (
        <div className="fixed inset-0 z-[210] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-lg bg-[#1C0D0C] border border-[#71302A] rounded-2xl p-4 shadow-2xl flex flex-col max-h-[88vh]">
            {isLoadingUserDetails && !userDetailsModal ? (
              <div className="py-12 text-center text-xs text-[#A6B8AE] font-bold">
                Loading user activity...
              </div>
            ) : userDetailsModal && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-[#301714]">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white truncate">
                      {userDetailsModal.user.first_name} {userDetailsModal.user.last_name}{" "}
                      <span className="text-xs text-[#A6B8AE]">(@{userDetailsModal.user.username})</span>
                    </div>
                    <div className="text-[10.5px] text-[#A6B8AE] font-mono">
                      TG ID: {userDetailsModal.user.telegram_id} • Balance: ${Number(userDetailsModal.user.balance_usdt).toFixed(2)} USDT
                    </div>
                  </div>
                  <button
                    onClick={() => setUserDetailsModal(null)}
                    className="w-7 h-7 rounded-lg bg-[#301714] text-[#A6B8AE] hover:text-white text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>

                {/* Quick Metadata */}
                <div className="grid grid-cols-2 gap-2 my-3 text-[10.5px] bg-[#140807] p-2.5 rounded-xl border border-[#301714]">
                  <div>
                    <span className="text-[#A6B8AE]">Country:</span>{" "}
                    <b className="text-white">{userDetailsModal.user.country_name || "None"} ({userDetailsModal.user.country_points} pts)</b>
                  </div>
                  <div>
                    <span className="text-[#A6B8AE]">Streak:</span>{" "}
                    <b className="text-[#FFC247]">{userDetailsModal.user.streak} days</b>
                  </div>
                  <div className="col-span-2 truncate">
                    <span className="text-[#A6B8AE]">Referred By:</span>{" "}
                    <b className="text-white">
                      {userDetailsModal.referrer
                        ? `${userDetailsModal.referrer.first_name} (@${userDetailsModal.referrer.username || userDetailsModal.referrer.telegram_id})`
                        : "Direct Join (No Referrer)"}
                    </b>
                  </div>
                  {userDetailsModal.user.ton_wallet && (
                    <div className="col-span-2 truncate font-mono text-[10px] text-[#5AC8FA]">
                      TON: {userDetailsModal.user.ton_wallet}
                    </div>
                  )}
                  {userDetailsModal.user.evm_wallet && (
                    <div className="col-span-2 truncate font-mono text-[10px] text-[#00D884]">
                      EVM: {userDetailsModal.user.evm_wallet}
                    </div>
                  )}
                </div>

                {/* Sub-Tabs */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-2 mb-2 border-b border-[#301714]">
                  {[
                    { id: "transactions", label: `Tx (${userDetailsModal.transactions.length})` },
                    { id: "referrals", label: `Ref (${userDetailsModal.referrals.length})` },
                    { id: "tasks", label: `Tasks (${userDetailsModal.tasks.length})` },
                    { id: "withdrawals", label: `WD (${userDetailsModal.withdrawals.length})` },
                    { id: "nfts", label: `NFTs (${userDetailsModal.nfts.length})` },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setUserDetailsTab(t.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap ${
                        userDetailsTab === t.id
                          ? "bg-[#00D884] text-[#041A11]"
                          : "bg-[#21100F] text-[#A6B8AE]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-[11px]">
                  {userDetailsTab === "transactions" && (
                    userDetailsModal.transactions.length === 0 ? (
                      <div className="text-center py-6 text-[#A6B8AE]">No transactions yet.</div>
                    ) : (
                      userDetailsModal.transactions.map((tx: any) => (
                        <div key={tx.id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{tx.description || tx.type}</div>
                            <div className="text-[10px] text-[#A6B8AE]">
                              {tx.type} • {new Date(tx.created_at).toLocaleString()}
                            </div>
                          </div>
                          <div className={`font-black whitespace-nowrap ${tx.amount_usdt >= 0 ? "text-[#00D884]" : "text-[#FF4D55]"}`}>
                            {tx.amount_usdt >= 0 ? "+" : ""}{Number(tx.amount_usdt).toFixed(2)} USDT
                          </div>
                        </div>
                      ))
                    )
                  )}

                  {userDetailsTab === "referrals" && (
                    userDetailsModal.referrals.length === 0 ? (
                      <div className="text-center py-6 text-[#A6B8AE]">No referred users yet.</div>
                    ) : (
                      userDetailsModal.referrals.map((r: any) => (
                        <div key={r.id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {r.first_name} (@{r.username || r.telegram_id})
                            </div>
                            <div className="text-[10px] text-[#A6B8AE] font-mono">
                              TG: {r.telegram_id} • Bal: ${Number(r.balance_usdt).toFixed(2)}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            r.referral_reward_paid === 1
                              ? "bg-[#063B2A] text-[#00D884]"
                              : "bg-[#B87916]/30 text-[#FFC247]"
                          }`}>
                            {r.referral_reward_paid === 1 ? "Reward Paid" : "Pending Channels"}
                          </span>
                        </div>
                      ))
                    )
                  )}

                  {userDetailsTab === "tasks" && (
                    userDetailsModal.tasks.length === 0 ? (
                      <div className="text-center py-6 text-[#A6B8AE]">No tasks recorded yet.</div>
                    ) : (
                      userDetailsModal.tasks.map((t: any) => (
                        <div key={t.task_id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{t.title}</div>
                            <div className="text-[10px] text-[#A6B8AE]">
                              Mode: {t.mode} • Ads: {t.ads_done} • +{t.reward_usdt} USDT
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#063B2A] text-[#00D884] text-[10px] font-extrabold uppercase">
                            {t.state}
                          </span>
                        </div>
                      ))
                    )
                  )}

                  {userDetailsTab === "withdrawals" && (
                    userDetailsModal.withdrawals.length === 0 ? (
                      <div className="text-center py-6 text-[#A6B8AE]">No withdrawals yet.</div>
                    ) : (
                      userDetailsModal.withdrawals.map((w: any) => (
                        <div key={w.id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] space-y-1">
                          <div className="flex justify-between font-bold text-white">
                            <span>{Number(w.amount_usdt).toFixed(2)} USDT</span>
                            <span className="uppercase text-[10px] text-[#FFC247]">{w.status}</span>
                          </div>
                          <div className="text-[10px] font-mono text-[#A6B8AE] break-all">{w.wallet_address}</div>
                          {w.fee_paid_usdt > 0 && (
                            <div className="text-[10px] text-[#00D884]">
                              Fee Paid: ${Number(w.fee_paid_usdt).toFixed(2)} ({w.fee_network})
                            </div>
                          )}
                        </div>
                      ))
                    )
                  )}

                  {userDetailsTab === "nfts" && (
                    userDetailsModal.nfts.length === 0 ? (
                      <div className="text-center py-6 text-[#A6B8AE]">No NFTs owned yet.</div>
                    ) : (
                      userDetailsModal.nfts.map((n: any) => (
                        <div key={n.order_id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] flex items-center gap-2.5">
                          <img src={n.image_url} alt={n.title} className="w-9 h-9 rounded-lg object-contain bg-[#21100F]" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-white truncate">{n.title} ({n.rarity})</div>
                            <div className="text-[10px] text-[#A6B8AE]">
                              Paid {n.purchase_price} {n.currency} ({n.network})
                            </div>
                          </div>
                        </div>
                      ))
                    )
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Adjust Balance Modal - Root Level: Always Centered on Screen */}
      {adjustModal && (
        <div className="fixed inset-0 z-[210] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-4 rounded-2xl bg-[#21100F] border border-[#D71920] space-y-3 shadow-2xl">
            <div className="text-sm font-extrabold text-white">
              Adjust Balance &amp; Points: {adjustModal.user.first_name || adjustModal.user.username}
            </div>
            <div className="text-xs text-[#A6B8AE]">
              Balance: <span className="text-[#00D884] font-bold">${adjustModal.user.balance_usdt?.toFixed(2)} USDT</span>
              {" • "}
              Points: <span className="text-[#FFC247] font-bold">{(adjustModal.user.points || 0).toLocaleString()} pts</span>
            </div>
            <div>
              <label className="text-[11px] text-[#A6B8AE] font-semibold">
                USDT to Add / Deduct (use minus for deduction, e.g. -5.00)
              </label>
              <input
                type="number"
                step="0.01"
                value={adjustModal.amount}
                onChange={(e) => setAdjustModal({ ...adjustModal, amount: e.target.value })}
                placeholder="e.g. 5.00 or -2.50"
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#A6B8AE] font-semibold">
                Points to Add / Deduct (use minus for deduction, e.g. -1000)
              </label>
              <input
                type="number"
                step="1"
                value={adjustModal.points}
                onChange={(e) => setAdjustModal({ ...adjustModal, points: e.target.value })}
                placeholder="e.g. 500 or -10285"
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#FFC247]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#A6B8AE] font-semibold">Reason</label>
              <input
                type="text"
                value={adjustModal.reason}
                onChange={(e) => setAdjustModal({ ...adjustModal, reason: e.target.value })}
                placeholder="Bonus reward, compensation..."
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => setAdjustModal(null)}
                className="py-2 rounded-xl bg-[#301714] text-xs font-bold text-[#A6B8AE]"
              >
                Cancel
              </button>
              <button
                onClick={handleAdjustBalance}
                className="py-2 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-xs font-extrabold text-[#041A11]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Task Modal Overlay - Root Level: Always Centered & Visible Without Scrolling */}
      {isAddingTask && (
        <div className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#1C0D0C] border border-[#71302A] rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#301714] flex-shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-base">{editingTask ? "✏️" : "➕"}</span>
                <h3 className="text-sm font-extrabold text-white truncate max-w-[260px]">
                  {editingTask ? `Edit Task #${editingTask.id}` : "Create New Task"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddingTask(false);
                  setEditingTask(null);
                  setAdminCheckResult(null);
                }}
                className="w-7 h-7 rounded-lg bg-[#301714] text-[#A68F8D] hover:text-white flex items-center justify-center text-xs font-bold active:scale-90"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleTaskSubmit} className="space-y-3 overflow-y-auto pr-1 flex-1">
              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Join Official Community"
                  className="w-full px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Category</label>
                  <select
                    value={taskForm.category}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                  >
                    <option value="daily">Daily Task</option>
                    <option value="special">Special Task</option>
                    <option value="partner">Partner Task</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Task Type</label>
                  <select
                    value={taskForm.mode}
                    onChange={(e) => {
                      setTaskForm((prev) => ({ ...prev, mode: e.target.value }));
                      setAdminCheckResult(null);
                    }}
                    disabled={editingTask && ["guild", "ad", "popup"].includes(editingTask.mode)}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884] disabled:opacity-75"
                  >
                    <option value="join">Telegram Channel Join</option>
                    <option value="link">Visit Link / Website</option>
                    <option value="social_verify">Social Follow + Username Verify (25s)</option>
                    {editingTask && editingTask.mode === "ad" && <option value="ad">In-App Video Ads</option>}
                    {editingTask && editingTask.mode === "guild" && <option value="guild">In-App Country Guild</option>}
                    {editingTask && editingTask.mode === "popup" && <option value="popup">In-App Sponsor Popup</option>}
                  </select>
                </div>
              </div>

              {taskForm.mode === "join" && (
                <div className="p-2.5 rounded-xl bg-[#100706] border border-[#51201B] space-y-1.5">
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block">
                    Channel Requirement Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTaskForm((prev) => ({ ...prev, is_mandatory: 1 }))}
                      className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border transition-all text-left ${
                        taskForm.is_mandatory === 1
                          ? "bg-amber-500/20 border-amber-400 text-amber-300"
                          : "bg-[#1C0D0C] border-[#301714] text-[#A6B8AE]"
                      }`}
                    >
                      🔐 Mandatory Access
                      <span className="block text-[9.5px] font-normal opacity-80 mt-0.5">
                        Required to enter app & claim daily
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskForm((prev) => ({ ...prev, is_mandatory: 0 }))}
                      className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border transition-all text-left ${
                        taskForm.is_mandatory !== 1
                          ? "bg-[#063B2A] border-[#00D884] text-[#00D884]"
                          : "bg-[#1C0D0C] border-[#301714] text-[#A6B8AE]"
                      }`}
                    >
                      📋 Optional Task
                      <span className="block text-[9.5px] font-normal opacity-80 mt-0.5">
                        Shown in Tasks tab to claim once
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Reward USDT</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={taskForm.reward_usdt}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, reward_usdt: e.target.value }))}
                    placeholder="0.20"
                    className="w-full px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Reward Points</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={taskForm.reward_points}
                    onChange={(e) => setTaskForm((prev) => ({ ...prev, reward_points: e.target.value }))}
                    placeholder="5"
                    className="w-full px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                  />
                </div>
              </div>

              {["join", "link", "social_verify"].includes(taskForm.mode) ? (
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold flex items-center justify-between mb-1">
                    <span>
                      {taskForm.mode === "join"
                        ? "Target Channel (@handle or link)"
                        : taskForm.mode === "social_verify"
                        ? "Social Link (Instagram / X / etc. https://...)"
                        : "Target URL (https://...)"}
                    </span>
                    <span className="text-[10px] text-[#FFC247] font-bold">Required</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={taskForm.url}
                    onChange={(e) => {
                      setTaskForm((prev) => ({ ...prev, url: e.target.value }));
                      setAdminCheckResult(null);
                    }}
                    placeholder={
                      taskForm.mode === "join"
                        ? "@MyChannel or https://t.me/MyChannel"
                        : taskForm.mode === "social_verify"
                        ? "https://instagram.com/... or https://x.com/..."
                        : "https://x.com/... or https://..."
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                  />

                  {taskForm.mode === "join" && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleCheckBotAdmin}
                          disabled={isCheckingBotAdmin}
                          className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#FFC247] to-[#B87916] text-[#0B0808] font-bold text-[10.5px] active:scale-95 flex items-center gap-1 shadow"
                        >
                          {isCheckingBotAdmin ? (
                            <>
                              <span className="animate-spin inline-block w-3 h-3 border-2 border-black border-t-transparent rounded-full"></span>
                              Checking Bot...
                            </>
                          ) : (
                            <>🤖 Check If Bot Is Admin</>
                          )}
                        </button>
                        <span className="text-[10px] text-[#8E7573]">Bot: @ChristmasWalletBot</span>
                      </div>

                      {adminCheckResult && (
                        <div
                          className={`p-2 rounded-xl border text-[11px] ${
                            adminCheckResult.ok
                              ? "bg-[#063B2A] border-[#00D884] text-[#00D884]"
                              : "bg-[#391513] border-[#FF4D55] text-[#FF4D55]"
                          }`}
                        >
                          {adminCheckResult.ok ? (
                            <div className="flex items-center gap-1.5 font-semibold">
                              <span>✅</span>
                              <span>Verified: Bot is Admin in &quot;{adminCheckResult.title}&quot;</span>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <div className="font-bold">⚠️ Bot is NOT an Admin!</div>
                              <div className="text-[10px] opacity-90">{adminCheckResult.error}</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-[#A6B8AE] flex items-center gap-2.5">
                  <span className="text-lg">📺</span>
                  <div>
                    <div className="font-bold text-white text-[11px]">
                      {taskForm.mode === "ad" ? "In-App Rewarded Video Ads" : taskForm.mode === "guild" ? "In-App Country Guild" : "In-App Feature"}
                    </div>
                    <div className="text-[10.5px] text-[#8E7573] mt-0.5">
                      Managed directly by in-app code (Monetag). No channel or external URL required.
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={taskForm.description}
                  onChange={(e) => setTaskForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Short task instructions..."
                  className="w-full px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                />
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center gap-2 pt-2 border-t border-[#301714]">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingTask(false);
                    setEditingTask(null);
                    setAdminCheckResult(null);
                  }}
                  className="flex-1 py-2 rounded-xl bg-[#301714] border border-[#51201B] text-xs font-bold text-[#A68F8D] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-xs shadow-lg active:scale-95"
                >
                  {editingTask ? "Save Changes" : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Top Navigation Bar - Streamlined, Compact & Clean */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#180A09] border-b border-[#301714] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FFC247] to-[#B87916] flex items-center justify-center shadow text-base">
            👑
          </div>
          <div>
            <div className="text-xs font-extrabold flex items-center gap-1.5 leading-none">
              <span>Admin Panel</span>
              <span className="text-[9px] px-1 py-0.5 rounded bg-[#D71920]/40 text-[#FFC247] font-bold border border-[#D71920]/60">
                MASTER
              </span>
            </div>
            <div className="text-[10px] text-[#8E7573] mt-0.5 font-mono">
              ID: {user?.telegram_id}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => openGuildModChat(modNotifications[0]?.country_code)}
            className={`relative px-2 h-7 rounded-lg border flex items-center gap-1 text-[11px] font-bold active:scale-95 ${
              modNotifications.length > 0
                ? "bg-[#3A2806] border-[#FFC247] text-[#FFC247]"
                : "bg-[#21100F] border-[#51201B] text-[#A68F8D] hover:text-white"
            }`}
            title="Guild Moderator Chats & @mod Alerts"
          >
            <span>💬</span>
            <span className="hidden sm:inline">Mod Chat</span>
            {modNotifications.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#FF4D55] text-white text-[9px] font-extrabold leading-tight">
                {modNotifications.length}
              </span>
            )}
          </button>
          <button
            onClick={fetchData}
            className="w-7 h-7 rounded-lg bg-[#21100F] border border-[#51201B] flex items-center justify-center text-[#A68F8D] hover:text-white active:scale-95 text-xs"
            title="Refresh Data"
          >
            <svg className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={handleLockPanel}
            className="px-2 py-1 rounded-lg bg-[#21100F] border border-[#51201B] text-[11px] font-bold text-[#FFC247] hover:bg-[#301714] active:scale-95 flex items-center gap-1"
            title="Lock Admin Panel"
          >
            <span>🔒</span>
            <span>Lock</span>
          </button>
          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-[#301714] border border-[#71302A] text-[11px] font-bold text-white hover:bg-[#421411] active:scale-95 flex items-center gap-1"
          >
            <span>✕</span>
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex overflow-x-auto no-scrollbar gap-1.5 px-3 py-2 bg-[#140807] border-b border-[#301714] flex-shrink-0">
        {[
          { id: "stats", label: "Statistics", icon: "📊" },
          { id: "tasks", label: "Tasks", icon: "📋" },
          { id: "streak", label: "Daily Streak", icon: "🔥" },
          { id: "settings", label: "Settings", icon: "⚙️" },
          { id: "withdrawals", label: "Withdrawals", icon: "💳" },
          { id: "nfts", label: "NFTs", icon: "🖼️" },
          { id: "users", label: "Users", icon: "👥" },
          { id: "admins", label: "Admins", icon: "🛡️" },
          { id: "promos", label: "Promos", icon: "🎟️" },
          { id: "broadcast", label: "Broadcast", icon: "📢" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] shadow-[0_2px_10px_rgba(0,216,132,0.3)]"
                : "bg-[#21100F] text-[#A6B8AE] border border-[#51201B] hover:text-white"
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Global @mod Notification Banner (Visible Anywhere in Admin Panel) */}
      {modNotifications.length > 0 && (
        <button
          type="button"
          onClick={() => openGuildModChat(modNotifications[0].country_code)}
          className="w-full px-3.5 py-2 bg-gradient-to-r from-[#3A2806] via-[#2B1B05] to-[#3A2806] border-b border-[#FFC247]/40 flex items-center justify-between gap-2 text-left hover:brightness-110 transition-all flex-shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs animate-pulse">🔔</span>
            <span className="text-[11px] font-extrabold text-[#FFC247] flex-shrink-0">
              {modNotifications.length} @mod {modNotifications.length === 1 ? "Question" : "Questions"}:
            </span>
            <span className="text-[11px] text-white truncate">
              [{modNotifications[0].country_name}] {modNotifications[0].sender_name}: &ldquo;{modNotifications[0].message}&rdquo;
            </span>
          </div>
          <span className="text-[10.5px] font-extrabold text-[#00D884] flex-shrink-0">
            Reply as Mod ›
          </span>
        </button>
      )}

      {/* Guild Moderator Chat Modal */}
      {modChatOpen && (
        <div className="fixed inset-0 z-[220] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-lg h-[82vh] rounded-2xl bg-[#1C0D0C] border border-[#FFC247]/50 shadow-2xl flex flex-col overflow-hidden">
            {/* Header + Guild Selector */}
            <div className="p-3 bg-[#140807] border-b border-[#301714] space-y-2 flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#FFC247] flex items-center gap-1.5">
                  <span>👑</span>
                  <span>
                    Guild Chat {modChatData ? `• ${modChatData.country_name} (#${modChatData.rank})` : ""}
                  </span>
                  {modChatData && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#063B2A] text-[#00D884] border border-[#00D884]/40">
                      Sending as: Mod {modChatData.mod_name}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setModChatOpen(false)}
                  className="px-2 py-1 rounded-lg bg-[#301714] text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={modChatData?.country_code || ""}
                  onChange={(e) => openGuildModChat(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0B0808] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#FFC247]"
                >
                  {(modChatGuilds.length > 0 ? modChatGuilds : [{ code: "in", name: "India", members: 0, points: 0 }]).map((g, idx) => (
                    <option key={g.code} value={g.code}>
                      #{idx + 1} {g.name} ({g.members} members) — Mod {getModeratorForRank(idx + 1)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => openGuildModChat(modChatData?.country_code)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#21100F] border border-[#51201B] text-xs text-[#FFC247] font-bold"
                >
                  ↻
                </button>
              </div>

              {modNotifications.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  <span className="text-[10px] text-[#FFC247] font-bold flex-shrink-0">@mod Alerts:</span>
                  {modNotifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => openGuildModChat(n.country_code)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 border ${
                        modChatData?.country_code === n.country_code
                          ? "bg-[#FFC247] text-[#1C0D0C] border-[#FFC247]"
                          : "bg-[#3A2806] text-[#FFC247] border-[#FFC247]/40"
                      }`}
                    >
                      {n.country_name}: {n.sender_name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Messages List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#100706]">
              {modChatLoading ? (
                <div className="text-center text-xs text-[#A6B8AE] py-8">Loading guild chat...</div>
              ) : !modChatData || modChatData.messages.length === 0 ? (
                <div className="text-center text-xs text-[#A6B8AE] py-8">No messages in this guild yet.</div>
              ) : (
                modChatData.messages.map((m) => {
                  const hasModTag = !m.is_mod && /@mod/i.test(m.message || "");
                  return (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl border text-xs ${
                        m.is_mod
                          ? "bg-[#063B2A]/40 border-[#00D884]/40 ml-6"
                          : hasModTag
                          ? "bg-[#3A2806]/50 border-[#FFC247]/60 mr-6"
                          : "bg-[#21100F] border-[#301714] mr-6"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`font-extrabold text-[10.5px] ${m.is_mod ? "text-[#00D884]" : hasModTag ? "text-[#FFC247]" : "text-[#A6B8AE]"}`}>
                          {m.sender_name}
                        </span>
                        <span className="text-[9.5px] text-[#8E7573]">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <div className="text-white break-words">{m.message}</div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Reply Input as Guild Moderator */}
            <form onSubmit={handleSendModReply} className="p-3 bg-[#140807] border-t border-[#301714] flex items-center gap-2 flex-shrink-0">
              <input
                type="text"
                value={modChatInput}
                onChange={(e) => setModChatInput(e.target.value)}
                placeholder={modChatData ? `Reply as 👑 Mod ${modChatData.mod_name}...` : "Type reply..."}
                maxLength={500}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0B0808] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
              />
              <button
                type="submit"
                disabled={isSendingModReply || !modChatInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] text-xs font-extrabold disabled:opacity-50"
              >
                {isSendingModReply ? "..." : "Send"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Admin Scrollable Viewport */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ================= TAB 1: STATISTICS ================= */}
        {activeTab === "stats" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Total Users</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {stats?.total_users?.toLocaleString() || 0}
                </div>
                <div className="text-[10.5px] text-[#00D884] mt-1 font-semibold">
                  Active Today: {stats?.active_today || 0}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Total USDT Held</div>
                <div className="text-2xl font-extrabold text-[#00D884] mt-1">
                  ${stats?.total_balance?.toFixed(2) || "0.00"}
                </div>
                <div className="text-[10.5px] text-[#A6B8AE] mt-1 font-semibold">
                  In User Wallets
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Pending Withdrawals</div>
                <div className="text-2xl font-extrabold text-[#FFC247] mt-1">
                  {stats?.pending_withdrawals || 0}
                </div>
                <div className="text-[10.5px] text-[#FF4D55] mt-1 font-semibold">
                  ${stats?.pending_withdraw_amount?.toFixed(2) || "0.00"} USDT waiting
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Total Paid Out</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  ${stats?.paid_withdraw_amount?.toFixed(2) || "0.00"}
                </div>
                <div className="text-[10.5px] text-[#00D884] mt-1 font-semibold">
                  Completed Withdrawals
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Total Referrals</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {stats?.total_referrals || 0}
                </div>
                <div className="text-[10.5px] text-[#A6B8AE] mt-1 font-semibold">
                  Successful Invites
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
                <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider">Tasks Completed</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {stats?.total_tasks_completed || 0}
                </div>
                <div className="text-[10.5px] text-[#A6B8AE] mt-1 font-semibold">
                  Across all users
                </div>
              </div>
            </div>

            {/* Top Countries Guilds */}
            <div className="p-4 rounded-2xl bg-[#21100F] border border-[#51201B]">
              <div className="text-xs font-bold text-[#FFC247] uppercase tracking-wider mb-2.5 flex items-center justify-between">
                <span>Top Country Guilds</span>
                <span className="text-[10px] text-[#A6B8AE]">Live Ranking</span>
              </div>
              <div className="space-y-2">
                {stats?.top_countries?.map((c: any, i: number) => (
                  <div key={c.code} className="flex items-center justify-between p-2 rounded-xl bg-[#140807] border border-[#301714]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#FFC247]">#{i + 1}</span>
                      <span className="text-sm font-bold text-white">{c.name}</span>
                    </div>
                    <div className="text-right text-xs">
                      <span className="font-extrabold text-[#00D884]">{c.points.toLocaleString()} pts</span>
                      <span className="text-[#A6B8AE] ml-2">({c.members} members)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: TASKS MANAGER ================= */}
        {activeTab === "tasks" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">Task Management</h3>
                <p className="text-[11px] text-[#A6B8AE]">Manage festive reward tasks shown to users</p>
              </div>
              <button
                onClick={() => {
                  setEditingTask(null);
                  setTaskForm({
                    title: "",
                    category: "daily",
                    reward_usdt: "0.20",
                    reward_points: "5",
                    mode: "link",
                    url: "",
                    description: "",
                    is_mandatory: 0,
                  });
                  setAdminCheckResult(null);
                  setIsAddingTask(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-bold text-xs shadow-md active:scale-95 flex items-center gap-1"
              >
                <span>+ Add Task</span>
              </button>
            </div>

            {/* Tasks List */}
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div key={t.id} className="p-3.5 rounded-2xl bg-[#21100F] border border-[#51201B] flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-white">{t.title}</span>
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#301714] border border-[#71302A] text-[#FFC247] font-bold">
                          {t.category}
                        </span>
                        <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-extrabold ${
                          t.mode === 'join' && t.is_mandatory === 1
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-500/50'
                            : t.mode === 'join'
                            ? 'bg-[#063B2A] text-[#00D884] border border-[#008F59]'
                            : t.mode === 'guild'
                            ? 'bg-purple-950/60 text-purple-300 border border-purple-500/50'
                            : t.mode === 'ad'
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-500/50'
                            : 'bg-[#140807] text-[#38BDF8] border border-[#0284C7]/50'
                        }`}>
                          {t.mode === 'join'
                            ? (t.is_mandatory === 1 ? 'MANDATORY · ACCESS' : 'OPTIONAL · JOIN')
                            : t.mode === 'guild'
                            ? 'GUILD'
                            : t.mode === 'ad'
                            ? 'AD'
                            : 'VISIT'}
                        </span>
                        {t.is_active === 0 ? (
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#3A1412] text-[#FF4D55] border border-[#71302A] font-extrabold">
                            Disabled
                          </span>
                        ) : (
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#063B2A] text-[#00D884] border border-[#008F59] font-extrabold">
                            Active
                          </span>
                        )}
                        {(t.is_system === 1 || [103, 104, 105, 106].includes(t.id) || ['guild', 'ad', 'popup'].includes(t.mode)) && (
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#2A0E0C] text-[#FFC247] border border-[#FFC247]/40 font-bold">
                            In-App Protected
                          </span>
                        )}
                      </div>
                      {t.description && (
                        <div className="text-[11px] text-[#A6B8AE] mt-0.5">{t.description}</div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-extrabold text-[#00D884]">+{t.reward_usdt} USDT</div>
                      <div className="text-[10px] text-[#FFC247] font-semibold">+{t.reward_points} pts</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#301714] text-[11px]">
                    <span className="text-[#A6B8AE] truncate max-w-[180px]">{t.url || "In-app action"}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleTask(t.id, t.is_active === 0 ? 1 : 0)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          t.is_active === 0
                            ? "bg-[#063B2A] text-[#00D884] hover:bg-[#008F59] hover:text-black border border-[#008F59]"
                            : "bg-[#301714] text-[#A68F8D] hover:bg-[#421411] border border-[#51201B]"
                        }`}
                        title={t.is_active === 0 ? "Click to enable" : "Click to disable"}
                      >
                        {t.is_active === 0 ? "Enable" : "Disable"}
                      </button>
                      <button
                        onClick={() => {
                          setEditingTask(t);
                          setTaskForm({
                            title: String(t.title || ""),
                            category: String(t.category || "daily"),
                            reward_usdt: String(t.reward_usdt ?? "0.20"),
                            reward_points: String(t.reward_points ?? "5"),
                            mode: String(t.mode || "link"),
                            url: String(t.url || ""),
                            description: String(t.description || ""),
                            is_mandatory: Number(t.is_mandatory) === 1 ? 1 : 0,
                          });
                          setAdminCheckResult(null);
                          setIsAddingTask(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#301714] text-xs font-bold text-white hover:bg-[#421411] active:scale-95"
                      >
                        Edit
                      </button>
                      {!(t.is_system === 1 || [103, 104, 105, 106].includes(t.id) || ['guild', 'ad', 'popup'].includes(t.mode)) && (
                        <button
                          onClick={() => handleDeleteTask(t.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#421411] text-xs font-bold text-[#FF4D55] hover:bg-[#FF4D55] hover:text-white"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB: DAILY STREAK CONFIGURATION ================= */}
        {activeTab === "streak" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center text-xl shadow-[0_0_12px_rgba(245,158,11,0.4)]">
                  🔥
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Daily Streak & Check-in Configuration</h3>
                  <p className="text-[11.5px] text-[#A6B8AE]">Dynamically adjust daily check-in rewards & Day 7 jackpot bonus</p>
                </div>
              </div>

              {/* Settings Form */}
              <form onSubmit={handleSaveStreakConfig} className="space-y-4 mt-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Daily Reward (Every Day 1-7) */}
                  <div className="p-3.5 rounded-xl bg-[#140807] border border-[#51201B]">
                    <label className="block text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider mb-1">
                      Daily Check-in Reward (USDT)
                    </label>
                    <div className="relative mt-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={streakConfig.daily_reward_usdt}
                        onChange={(e) => setStreakConfig({ ...streakConfig, daily_reward_usdt: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 bg-[#21100F] border border-[#71302A] rounded-lg text-white font-extrabold text-sm focus:outline-none focus:border-[#00D884]"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USDT</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mt-1.5">Users receive this base reward every single day (Days 1–7).</p>
                  </div>

                  {/* Extra 7-Day Streak Bonus */}
                  <div className="p-3.5 rounded-xl bg-[#140807] border-2 border-amber-500/50 shadow-[0_0_12px_rgba(245,158,11,0.15)]">
                    <label className="block text-[11px] font-bold text-amber-300 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <span>🎉 Extra 7-Day Streak Bonus (USDT)</span>
                    </label>
                    <div className="relative mt-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={streakConfig.day7_reward_usdt}
                        onChange={(e) => setStreakConfig({ ...streakConfig, day7_reward_usdt: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 bg-[#21100F] border border-amber-500/80 rounded-lg text-amber-300 font-black text-sm focus:outline-none focus:border-amber-400"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-amber-300">USDT</span>
                    </div>
                    <p className="text-[10px] text-amber-200/80 mt-1.5 font-medium">Extra bonus given on Day 7 in addition to the daily reward.</p>
                  </div>

                  {/* Reward Points */}
                  <div className="p-3.5 rounded-xl bg-[#140807] border border-[#51201B]">
                    <label className="block text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider mb-1">
                      Points Per Check-in (pts)
                    </label>
                    <div className="relative mt-1">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        required
                        value={streakConfig.reward_points}
                        onChange={(e) => setStreakConfig({ ...streakConfig, reward_points: parseInt(e.target.value) || 0 })}
                        className="w-full px-3 py-2 bg-[#21100F] border border-[#71302A] rounded-lg text-white font-extrabold text-sm focus:outline-none focus:border-[#00D884]"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">pts</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mt-1.5">Country Guild leaderboard points credited to user on check-in.</p>
                  </div>
                </div>

                {/* Live Preview of What Users See */}
                <div className="p-3.5 rounded-xl bg-[#140807] border border-[#301714]">
                  <div className="text-[11px] font-bold text-[#A6B8AE] uppercase tracking-wider mb-2">
                    Live User Preview
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[#21100F] border border-[#51201B] flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-white">Days 1 to 6 Check-in</div>
                        <div className="text-[11px] text-[#A6B8AE] mt-0.5">Standard daily reward</div>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-extrabold text-[#00D884]">+{Number(streakConfig.daily_reward_usdt || 0).toFixed(2)} USDT</span>
                        <div className="text-[10px] text-[#A6B8AE]">+{streakConfig.reward_points} pts</div>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-gradient-to-r from-[#38160E] to-[#2B100F] border border-amber-500/50 flex items-center justify-between shadow-sm">
                      <div>
                        <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                          <span>🎁 Day 7 Total Reward</span>
                        </div>
                        <div className="text-[11px] text-amber-200/70 mt-0.5">Daily ({Number(streakConfig.daily_reward_usdt || 0).toFixed(2)}$) + Extra Bonus ({Number(streakConfig.day7_reward_usdt || 0).toFixed(2)}$)</div>
                      </div>
                      <div className="text-right">
                        <span className="text-base font-black text-amber-300">+{(Number(streakConfig.daily_reward_usdt || 0) + Number(streakConfig.day7_reward_usdt || 0)).toFixed(2)} USDT</span>
                        <div className="text-[10px] text-amber-200/80">+{streakConfig.reward_points} pts</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={isSavingStreak}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-sm shadow-[0_2px_12px_rgba(0,216,132,0.35)] hover:opacity-95 active:scale-95 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSavingStreak ? (
                      <>
                        <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <>
                        <span>💾</span>
                        <span>Save Streak Configuration</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB: GLOBAL SYSTEM SETTINGS ================= */}
        {activeTab === "settings" && (
          <div className="space-y-4 animate-fadeUp">
            {/* Startup App Notice / Announcement Card Editor */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#FFC247]/50 shadow-lg space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#51201B]">
                <div>
                  <h3 className="text-sm font-extrabold text-[#FFC247] flex items-center gap-2">
                    <span>📣</span> Startup App Notice Card
                  </h3>
                  <p className="text-[11px] text-[#A6B8AE] mt-0.5">
                    Shown once when a user opens the Mini App (not repeated on reloads).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const nextEnabled = systemSettings.startup_notice_enabled === false;
                    try {
                      const res = await fetch("/api/admin", {
                        method: "POST",
                        headers: getHeaders(),
                        body: JSON.stringify({
                          action: "update_settings",
                          sessionToken: sessionToken || undefined,
                          startup_notice_enabled: nextEnabled ? 1 : 0,
                        }),
                      });
                      const data = await res.json();
                      if (!data.ok) throw new Error(data.error);
                      setSystemSettings(data.settings);
                      onSettingsUpdated?.(data.settings);
                      showToast(nextEnabled ? "Startup Notice Enabled!" : "Startup Notice Hidden!");
                    } catch (err: any) {
                      showToast(err.message, "error");
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    systemSettings.startup_notice_enabled !== false
                      ? "bg-[#063B2A] text-[#00D884] border border-[#008F59]"
                      : "bg-[#421411] text-[#FF4D55] border border-[#71302A]"
                  }`}
                >
                  {systemSettings.startup_notice_enabled !== false ? "Enabled" : "Hidden"}
                </button>
              </div>

              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Notice Title</label>
                <input
                  type="text"
                  value={systemSettings.startup_notice_title ?? "🎉 Big Withdrawal Announcement!"}
                  onChange={(e) => setSystemSettings({ ...systemSettings, startup_notice_title: e.target.value })}
                  placeholder="🎉 Big Withdrawal Announcement!"
                  className="w-full bg-[#140807] border border-[#51201B] rounded-xl px-3 py-2 text-xs text-white font-bold focus:border-[#FFC247] outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Notice / Announcement Message</label>
                <textarea
                  rows={4}
                  value={systemSettings.startup_notice_body ?? ""}
                  onChange={(e) => setSystemSettings({ ...systemSettings, startup_notice_body: e.target.value })}
                  placeholder="Write your withdrawal announcement or notice here..."
                  className="w-full bg-[#140807] border border-[#51201B] rounded-xl px-3 py-2 text-xs text-white leading-relaxed focus:border-[#FFC247] outline-none"
                />
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch("/api/admin", {
                      method: "POST",
                      headers: getHeaders(),
                      body: JSON.stringify({
                        action: "update_settings",
                        sessionToken: sessionToken || undefined,
                        startup_notice_enabled: systemSettings.startup_notice_enabled === false ? 0 : 1,
                        startup_notice_title: systemSettings.startup_notice_title || "",
                        startup_notice_body: systemSettings.startup_notice_body || "",
                      }),
                    });
                    const data = await res.json();
                    if (!data.ok) throw new Error(data.error);
                    setSystemSettings(data.settings);
                    onSettingsUpdated?.(data.settings);
                    showToast("Startup Notice saved!");
                  } catch (err: any) {
                    showToast(err.message, "error");
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FFC247] to-[#FF9500] text-[#1C0D0C] font-extrabold text-xs shadow active:scale-98"
              >
                💾 Save Startup Notice
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#2B100F] to-[#160B0A] border border-[#71302A] shadow-lg">
              <div className="flex items-center justify-between pb-3 border-b border-[#51201B]">
                <div>
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <span>⚙️</span> Dynamic System Settings
                  </h3>
                  <p className="text-xs text-[#A6B8AE] mt-0.5">
                    Real-time global configuration for welcome bonus, referral reward, minimum withdrawal, and marketing prize pool.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-[#00D884]/20 text-[#00D884] border border-[#00D884]/30">
                  Live Sync
                </span>
              </div>

              {/* Dynamic Settings Form */}
              <form onSubmit={handleSaveSystemSettings} className="space-y-4 mt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Welcome Bonus */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🎁</span> Welcome Bonus
                      </label>
                      <span className="text-[11px] font-bold text-[#00D884]">{Number(systemSettings.welcome_bonus_usdt || 0).toFixed(2)} USDT</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Credited automatically to new users upon registering via bot or WebApp.
                    </p>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={systemSettings.welcome_bonus_usdt}
                        onChange={(e) => setSystemSettings({ ...systemSettings, welcome_bonus_usdt: parseFloat(e.target.value) || 0 })}
                        required
                        className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USDT</span>
                    </div>
                  </div>

                  {/* Referral Reward */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>👥</span> Referral Reward
                      </label>
                      <span className="text-[11px] font-bold text-[#00D884]">+{Number(systemSettings.referral_reward_usdt || 0).toFixed(2)} USDT</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Credited to referrer once their friend joins all mandatory Telegram channels.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={systemSettings.referral_reward_usdt}
                          onChange={(e) => setSystemSettings({ ...systemSettings, referral_reward_usdt: parseFloat(e.target.value) || 0 })}
                          required
                          className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                        />
                        <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USDT</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={systemSettings.referral_reward_points ?? 0}
                          onChange={(e) => setSystemSettings({ ...systemSettings, referral_reward_points: parseInt(e.target.value, 10) || 0 })}
                          className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                        />
                        <span className="absolute right-3 top-2 text-xs font-bold text-[#FFC247]">PTS</span>
                      </div>
                    </div>
                  </div>

                  {/* Minimum Withdrawal */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>💳</span> Minimum Withdrawal
                      </label>
                      <span className="text-[11px] font-bold text-[#FFD700]">{Number(systemSettings.min_withdraw || 0).toFixed(2)} USDT</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Minimum wallet balance required for users to submit a withdrawal request.
                    </p>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={systemSettings.min_withdraw}
                        onChange={(e) => setSystemSettings({ ...systemSettings, min_withdraw: parseFloat(e.target.value) || 0 })}
                        required
                        className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USDT</span>
                    </div>
                  </div>

                  {/* Withdrawal Network Fee (EVM) */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🦊</span> EVM Fee (BNB / ETH / POL)
                      </label>
                      <span className="text-[11px] font-bold text-[#FF5A5F]">${Number(systemSettings.withdraw_fee || 0).toFixed(2)} USD</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      USD fee auto-converted to live BNB, ETH, or POL price on withdrawal.
                    </p>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={systemSettings.withdraw_fee}
                        onChange={(e) => setSystemSettings({ ...systemSettings, withdraw_fee: parseFloat(e.target.value) || 0 })}
                        required
                        className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USD</span>
                    </div>
                  </div>

                  {/* TON Withdrawal Fee */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>💎</span> TON Withdrawal Fee
                      </label>
                      <span className="text-[11px] font-bold text-[#5AC8FA]">{Number(systemSettings.ton_withdraw_fee ?? 2).toFixed(2)} TON</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Fixed TON amount charged directly for TON Wallet (Walt) withdrawals.
                    </p>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={systemSettings.ton_withdraw_fee ?? 2}
                        onChange={(e) => setSystemSettings({ ...systemSettings, ton_withdraw_fee: parseFloat(e.target.value) || 0 })}
                        required
                        className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">TON</span>
                    </div>
                  </div>

                  {/* Withdrawals ON / OFF Control (All Users) */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🚦</span> Withdrawals Status (Allow All)
                      </label>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        systemSettings.withdrawals_enabled !== false
                          ? "bg-[#063B2A] text-[#00D884]"
                          : "bg-red-500/20 text-red-400"
                      }`}>
                        {systemSettings.withdrawals_enabled !== false ? "ALLOW ALL (ON)" : "PAUSED (OFF)"}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Turn withdrawals ON or OFF globally for all users.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSystemSettings({ ...systemSettings, withdrawals_enabled: true })}
                        className={`py-2 rounded-lg text-xs font-extrabold border ${
                          systemSettings.withdrawals_enabled !== false
                            ? "bg-[#00D884] text-[#041A11] border-[#00D884]"
                            : "bg-[#140807] text-[#A6B8AE] border-[#51201B]"
                        }`}
                      >
                        ▶ Allow All (ON)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSystemSettings({ ...systemSettings, withdrawals_enabled: false })}
                        className={`py-2 rounded-lg text-xs font-extrabold border ${
                          systemSettings.withdrawals_enabled === false
                            ? "bg-[#FF4D55] text-white border-[#FF4D55]"
                            : "bg-[#140807] text-[#A6B8AE] border-[#51201B]"
                        }`}
                      >
                        ⏸ Close All (OFF)
                      </button>
                    </div>
                  </div>

                  {/* Campaign Withdrawals ON / OFF Control (100+ Points & Admin) */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🏆</span> Campaign Withdrawals (100+ Pts)
                      </label>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        systemSettings.campaign_withdrawals_enabled
                          ? "bg-[#063B2A] text-[#00D884]"
                          : "bg-red-500/20 text-red-400"
                      }`}>
                        {systemSettings.campaign_withdrawals_enabled ? "OPEN (ON)" : "CLOSED (OFF)"}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Closed by default. Turn ON to unlock Withdraw only for Admin &amp; users with 100+ campaign points.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSystemSettings({ ...systemSettings, campaign_withdrawals_enabled: true })}
                        className={`py-2 rounded-lg text-xs font-extrabold border ${
                          systemSettings.campaign_withdrawals_enabled
                            ? "bg-[#00D884] text-[#041A11] border-[#00D884]"
                            : "bg-[#140807] text-[#A6B8AE] border-[#51201B]"
                        }`}
                      >
                        ▶ Open Campaign (ON)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSystemSettings({ ...systemSettings, campaign_withdrawals_enabled: false })}
                        className={`py-2 rounded-lg text-xs font-extrabold border ${
                          !systemSettings.campaign_withdrawals_enabled
                            ? "bg-[#FF4D55] text-white border-[#FF4D55]"
                            : "bg-[#140807] text-[#A6B8AE] border-[#51201B]"
                        }`}
                      >
                        ⏸ Close (OFF)
                      </button>
                    </div>
                  </div>

                  {/* Timed Withdrawal Slot / Window Control */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>⏱️</span> Timed Withdrawal Slot
                      </label>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        systemSettings.withdraw_window_ends_at && systemSettings.withdraw_window_ends_at > Date.now()
                          ? "bg-[#063B2A] text-[#00D884]"
                          : "bg-[#140807] text-[#A6B8AE]"
                      }`}>
                        {systemSettings.withdraw_window_ends_at && systemSettings.withdraw_window_ends_at > Date.now()
                          ? `Ends ${new Date(systemSettings.withdraw_window_ends_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                          : "No Active Timer"}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Set how many hours to open withdrawals for everyone. Shows a live countdown and auto-locks when time ends (click Save Settings after).
                    </p>
                    <div className="flex items-center gap-1.5 mb-2">
                      {["1", "2", "6", "10"].map((hrs) => (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => setSlotHoursInput(hrs)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border ${
                            slotHoursInput === hrs
                              ? "bg-[#00D884]/20 text-[#00D884] border-[#00D884]"
                              : "bg-[#140807] text-[#A6B8AE] border-[#51201B]"
                          }`}
                        >
                          {hrs}h
                        </button>
                      ))}
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={slotHoursInput}
                        onChange={(e) => setSlotHoursInput(e.target.value)}
                        className="w-20 bg-[#140807] border border-[#51201B] rounded-lg px-2 py-1 text-xs text-white font-mono font-bold text-center outline-none focus:border-[#00D884]"
                        placeholder="Hours"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const hrs = Math.max(0.1, parseFloat(slotHoursInput) || 1);
                          setSystemSettings({
                            ...systemSettings,
                            withdrawals_enabled: true,
                            withdraw_window_ends_at: Date.now() + Math.round(hrs * 3600 * 1000),
                          });
                        }}
                        className="py-2 rounded-lg text-xs font-extrabold border bg-[#00D884] text-[#041A11] border-[#00D884]"
                      >
                        ▶ Start {slotHoursInput || "1"}h Slot
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSystemSettings({
                            ...systemSettings,
                            withdrawals_enabled: false,
                            withdraw_window_ends_at: null,
                          })
                        }
                        className="py-2 rounded-lg text-xs font-extrabold border bg-[#FF4D55]/20 text-[#FF6B73] border-[#FF4D55]/60"
                      >
                        ⏹ Clear &amp; Close Slot
                      </button>
                    </div>
                  </div>

                  {/* TON / USD Price Rate */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17]">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>💎</span> TON Price (USD)
                      </label>
                      <span className="text-[11px] font-bold text-[#5AC8FA]">${Number(systemSettings.ton_price_usd || 5).toFixed(2)}</span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Used to convert USD withdrawal fee into TON for TON Connect payments.
                    </p>
                    <input
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={systemSettings.ton_price_usd ?? 5.0}
                      onChange={(e) => setSystemSettings({ ...systemSettings, ton_price_usd: parseFloat(e.target.value) || 5.0 })}
                      className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                    />
                  </div>

                  {/* Admin TON Receiving Wallet */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17] sm:col-span-2">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5 mb-1">
                      <span>⏸️</span> Withdrawal Paused Message (Shown when Withdrawals = OFF)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Withdrawals start from 20th December."
                      value={systemSettings.withdraw_paused_message || ""}
                      onChange={(e) => setSystemSettings({ ...systemSettings, withdraw_paused_message: e.target.value })}
                      className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white focus:border-[#00D884] outline-none"
                    />
                  </div>

                  {/* Admin TON Receiving Wallet */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17] sm:col-span-2">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5 mb-1">
                      <span>💎</span> Admin TON Receiving Wallet (Primary for NFTs &amp; Fees)
                    </label>
                    <input
                      type="text"
                      placeholder="UQ... or EQ... TON address"
                      value={systemSettings.admin_ton_wallet || ""}
                      onChange={(e) => setSystemSettings({ ...systemSettings, admin_ton_wallet: e.target.value })}
                      className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white font-mono focus:border-[#00D884] outline-none"
                    />
                  </div>

                  {/* Admin BSC / EVM Receiving Wallet */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17] sm:col-span-2">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5 mb-1">
                      <span>🦊</span> Admin BSC/BEP20 Receiving Wallet (Trust Wallet / MetaMask)
                    </label>
                    <input
                      type="text"
                      placeholder="0x... BEP20 address"
                      value={systemSettings.admin_evm_wallet || ""}
                      onChange={(e) => setSystemSettings({ ...systemSettings, admin_evm_wallet: e.target.value })}
                      className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white font-mono focus:border-[#00D884] outline-none"
                    />
                  </div>

                  {/* Grand Prize Pool */}
                  <div className="p-3.5 rounded-xl bg-[#1D0C0B] border border-[#481B17] sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🏆</span> Grand Prize Pool
                      </label>
                      <span className="text-[11px] font-bold text-[#00D884]">
                        ${Number(systemSettings.prize_pool_usdt || 0).toLocaleString()} USDT
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A6B8AE] mb-2">
                      Displayed on the Telegram bot welcome message, promotions, and marketing banners.
                    </p>
                    <div className="relative">
                      <input
                        type="number"
                        step="1000"
                        min="0"
                        value={systemSettings.prize_pool_usdt}
                        onChange={(e) => setSystemSettings({ ...systemSettings, prize_pool_usdt: parseFloat(e.target.value) || 0 })}
                        required
                        className="w-full bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-sm text-white font-mono font-bold focus:border-[#00D884] outline-none"
                      />
                      <span className="absolute right-3 top-2 text-xs font-bold text-[#A6B8AE]">USDT</span>
                    </div>
                  </div>
                </div>

                {/* Live Preview Callout */}
                <div className="p-3.5 rounded-xl bg-[#170908] border border-[#481B17] text-xs space-y-1">
                  <div className="font-extrabold text-[#00D884] flex items-center gap-1.5">
                    <span>⚡</span> Live Bot &amp; App Synchronization Preview
                  </div>
                  <div className="text-[#A6B8AE] text-[11px] leading-relaxed">
                    • <b>Bot Welcome:</b> &quot;🎁 You received a {Number(systemSettings.welcome_bonus_usdt || 0).toFixed(2)} USDT Welcome Bonus!&quot;<br />
                    • <b>Prize Pool:</b> &quot;🏆 Grand Prize Pool: {Number(systemSettings.prize_pool_usdt || 0).toLocaleString()} USDT Giveaway&quot;<br />
                    • <b>Referral Rewards:</b> +{Number(systemSettings.referral_reward_usdt || 0).toFixed(2)} USDT credited per referral.<br />
                    • <b>Withdrawal Check:</b> Min {Number(systemSettings.min_withdraw || 0).toFixed(2)} USDT (Fee: {Number(systemSettings.withdraw_fee || 0).toFixed(2)} USDT).
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-sm shadow-[0_2px_12px_rgba(0,216,132,0.35)] hover:opacity-95 active:scale-95 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSavingSettings ? (
                      <>
                        <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        <span>Saving Settings...</span>
                      </>
                    ) : (
                      <>
                        <span>💾</span>
                        <span>Save System Settings</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB 3: WITHDRAWALS ================= */}
        {activeTab === "withdrawals" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">Withdrawal Requests</h3>
                <p className="text-[11px] text-[#A6B8AE]">Review and process pending USDT withdrawals</p>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {[
                { id: "all", label: "All" },
                { id: "processing", label: "Pending" },
                { id: "completed", label: "Completed" },
                { id: "rejected", label: "Rejected" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setWithdrawalFilter(f.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    withdrawalFilter === f.id
                      ? "bg-[#D71920] text-white"
                      : "bg-[#21100F] border border-[#51201B] text-[#A6B8AE]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Withdrawals List */}
            <div className="space-y-3">
              {withdrawals.length === 0 ? (
                <div className="p-8 text-center text-[#A6B8AE] text-xs font-semibold">
                  No withdrawals found for this filter.
                </div>
              ) : (
                withdrawals.map((w) => (
                  <div key={w.id} className="p-3.5 rounded-2xl bg-[#21100F] border border-[#51201B] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {w.first_name || w.username || `User #${w.user_id}`}
                        </div>
                        <div className="text-[10px] text-[#A6B8AE]">TG ID: {w.telegram_id}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-[#00D884]">
                          {w.send_usdt?.toFixed(2)} USDT
                        </div>
                        <div className="text-[10px] text-[#A6B8AE]">Req: {w.amount_usdt?.toFixed(2)}</div>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-[#140807] border border-[#301714] space-y-1">
                      <div className="text-[10px] text-[#A6B8AE] font-semibold">BEP20 Wallet:</div>
                      <div className="text-xs font-mono text-[#FFC247] break-all select-all">
                        {w.wallet_address}
                      </div>
                      {w.fee_paid_usdt > 0 && (
                        <div className="pt-1 border-t border-[#301714] flex items-center justify-between text-[10px]">
                          <span className="text-[#00D884] font-bold">
                            ✓ Fee Paid: ${Number(w.fee_paid_usdt).toFixed(2)} ({(w.fee_network || "ton").toUpperCase()})
                          </span>
                          {w.fee_tx_hash && (
                            <span className="font-mono text-[#A6B8AE] truncate max-w-[140px]" title={w.fee_tx_hash}>
                              TX: {String(w.fee_tx_hash).slice(0, 10)}...
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#301714]">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        w.status === "completed"
                          ? "bg-[#063B2A] text-[#00D884]"
                          : w.status === "rejected"
                          ? "bg-[#421411] text-[#FF4D55]"
                          : "bg-[#B87916]/30 text-[#FFC247]"
                      }`}>
                        {w.status}
                      </span>

                      {w.status === "processing" && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleWithdrawalAction(w, "reject")}
                            className="px-2.5 py-1 rounded-lg bg-[#421411] text-xs font-bold text-[#FF4D55] hover:bg-[#FF4D55] hover:text-white"
                          >
                            Reject & Refund
                          </button>
                          <button
                            onClick={() => handleWithdrawalAction(w, "approve")}
                            className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#00D884] to-[#008F59] text-xs font-extrabold text-[#041A11] shadow-md active:scale-95"
                          >
                            ✓ Approve
                          </button>
                        </div>
                      )}

                      {w.status === "completed" && (
                        <div className="flex items-center gap-2">
                          {w.tx_hash && (
                            <button
                              onClick={() => {
                                const raw = w.tx_hash.trim();
                                const url = raw.startsWith("http") ? raw : `https://bscscan.com/tx/${raw}`;
                                window.open(url, "_blank");
                              }}
                              className="text-[#00D884] font-extrabold text-[11.5px] hover:underline"
                            >
                              View TX ›
                            </button>
                          )}
                          <button
                            onClick={() => setEditTxModal({ id: w.id, currentTx: w.tx_hash || "" })}
                            className="px-2 py-0.5 rounded bg-[#301714] text-[10px] text-[#FFC247] font-bold hover:bg-[#421411]"
                          >
                            {w.tx_hash ? "Edit TX" : "+ Add TX"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal: Approve Withdrawal with TX Hash/Link */}
            {approveModal && (
              <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">
                <div className="w-full max-w-sm p-4 rounded-2xl bg-[#21100F] border border-[#00D884] space-y-3 shadow-2xl animate-fadeUp">
                  <div className="text-sm font-extrabold text-white flex items-center justify-between">
                    <span>Approve Withdrawal</span>
                    <span className="text-[#00D884] font-bold">{approveModal.withdrawal.send_usdt} USDT</span>
                  </div>
                  <div className="text-[11px] text-[#A6B8AE] space-y-1 bg-[#140807] p-2.5 rounded-xl border border-[#301714]">
                    <div><b>User:</b> {approveModal.withdrawal.first_name || approveModal.withdrawal.username} (TG: {approveModal.withdrawal.telegram_id})</div>
                    <div className="break-all font-mono text-[10px] text-[#FFC247]"><b>BEP20:</b> {approveModal.withdrawal.wallet_address}</div>
                  </div>
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold">
                      Transaction Hash or BscScan Link <span className="text-[#FFC247]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={approveModal.txHash}
                      onChange={(e) => setApproveModal({ ...approveModal, txHash: e.target.value })}
                      placeholder="e.g. 0x5bc49... or https://bscscan.com/tx/0x..."
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884] font-mono"
                    />
                    <div className="text-[10px] text-[#A6B8AE] mt-1">
                      The user will see "View TX ›" linking directly to this transaction.
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => setApproveModal(null)}
                      className="py-2 rounded-xl bg-[#301714] text-xs font-bold text-[#A6B8AE]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirmApproval}
                      className="py-2 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-xs font-extrabold text-[#041A11]"
                    >
                      Confirm & Complete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal: Edit Existing TX Hash */}
            {editTxModal && (
              <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">
                <div className="w-full max-w-sm p-4 rounded-2xl bg-[#21100F] border border-[#FFC247] space-y-3 shadow-2xl animate-fadeUp">
                  <div className="text-sm font-extrabold text-white">
                    Update Transaction Link
                  </div>
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold">
                      Transaction Hash or Link
                    </label>
                    <input
                      type="text"
                      required
                      value={editTxModal.currentTx}
                      onChange={(e) => setEditTxModal({ ...editTxModal, currentTx: e.target.value })}
                      placeholder="e.g. 0x5bc49... or https://bscscan.com/tx/0x..."
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884] font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => setEditTxModal(null)}
                      className="py-2 rounded-xl bg-[#301714] text-xs font-bold text-[#A6B8AE]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleUpdateTxLink}
                      className="py-2 rounded-xl bg-gradient-to-r from-[#FFC247] to-[#B87916] text-xs font-extrabold text-[#041A11]"
                    >
                      Save Link
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB: NFTs MANAGEMENT ================= */}
        {activeTab === "nfts" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">NFT Program Marketplace</h3>
                <p className="text-[11px] text-[#A6B8AE]">Add, edit, or pause NFTs sold for TON &amp; USDT</p>
              </div>
              <button
                onClick={() => {
                  setEditingNft(null);
                  setNftForm({
                    title: "",
                    description: "",
                    image_url: "/assets/gift_box_3d.webp",
                    price_ton: "0.5",
                    price_usdt: "2.50",
                    rarity: "Rare",
                    max_supply: "100",
                  });
                  setIsAddingNft(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#00D884] text-[#041A11] text-xs font-extrabold shadow active:scale-95"
              >
                + Add NFT
              </button>
            </div>

            {isAddingNft && (
              <form onSubmit={handleNftSubmit} className="p-4 rounded-2xl bg-[#21100F] border border-[#71302A] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white">
                    {editingNft ? `Edit NFT #${editingNft.id}` : "Create New NFT"}
                  </span>
                  <button type="button" onClick={() => setIsAddingNft(false)} className="text-xs text-[#A6B8AE]">
                    ✕ Close
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="NFT Title"
                    value={nftForm.title}
                    onChange={(e) => setNftForm({ ...nftForm, title: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={nftForm.rarity}
                    onChange={(e) => setNftForm({ ...nftForm, rarity: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="Rare">Rare</option>
                    <option value="Epic">Epic</option>
                    <option value="Legendary">Legendary</option>
                    <option value="Mythic">Mythic</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Image URL (e.g. /assets/gift_box_3d.webp)"
                    value={nftForm.image_url}
                    onChange={(e) => setNftForm({ ...nftForm, image_url: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white sm:col-span-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="Price TON"
                    value={nftForm.price_ton}
                    onChange={(e) => setNftForm({ ...nftForm, price_ton: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    placeholder="Price USDT"
                    value={nftForm.price_usdt}
                    onChange={(e) => setNftForm({ ...nftForm, price_usdt: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="Max Supply (0 = unlimited)"
                    value={nftForm.max_supply}
                    onChange={(e) => setNftForm({ ...nftForm, max_supply: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white sm:col-span-2"
                  />
                  <textarea
                    placeholder="Description"
                    value={nftForm.description}
                    onChange={(e) => setNftForm({ ...nftForm, description: e.target.value })}
                    className="bg-[#140807] border border-[#51201B] rounded-lg px-3 py-2 text-xs text-white sm:col-span-2"
                    rows={2}
                  />
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-[#00D884] text-[#041A11] text-xs font-extrabold">
                  {editingNft ? "Save NFT Changes" : "Create NFT"}
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {nftsList.map((n) => (
                <div key={n.id} className="p-3 rounded-2xl bg-[#21100F] border border-[#51201B] flex items-center gap-3">
                  <img src={n.image_url} alt={n.title} className="w-12 h-12 rounded-xl object-contain bg-[#140807] p-1" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {n.title} <span className="text-[10px] text-[#FFC247]">({n.rarity})</span>
                    </div>
                    <div className="text-[11px] text-[#00D884] font-bold">
                      {n.price_ton} TON / ${Number(n.price_usdt).toFixed(2)} USDT · Minted: {n.minted_count}/{n.max_supply || "∞"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggleNftActive(n)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        n.is_active === 1 ? "bg-[#063B2A] text-[#00D884]" : "bg-[#421411] text-[#FF4D55]"
                      }`}
                    >
                      {n.is_active === 1 ? "Active" : "Paused"}
                    </button>
                    <button
                      onClick={() => {
                        setEditingNft(n);
                        setNftForm({
                          title: n.title,
                          description: n.description || "",
                          image_url: n.image_url,
                          price_ton: String(n.price_ton),
                          price_usdt: String(n.price_usdt),
                          rarity: n.rarity || "Rare",
                          max_supply: String(n.max_supply || 100),
                        });
                        setIsAddingNft(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-[#301714] text-[10px] text-white font-bold"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteNft(n.id)}
                      className="px-2 py-1 rounded-lg bg-[#421411] text-[10px] text-[#FF4D55] font-bold"
                    >
                      Del
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Recent NFT Orders */}
            <div className="pt-2">
              <h4 className="text-xs font-extrabold text-white mb-2">Recent NFT Orders ({nftOrders.length})</h4>
              <div className="space-y-2">
                {nftOrders.slice(0, 15).map((o) => (
                  <div key={o.id} className="p-2.5 rounded-xl bg-[#140807] border border-[#301714] flex items-center justify-between text-[11px]">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {o.nft_title} — {o.first_name || o.username || `TG ${o.telegram_id}`}
                      </div>
                      <div className="text-[10px] text-[#A6B8AE] font-mono truncate">
                        {o.amount} {o.currency} ({o.network}) · {o.wallet_address ? `${o.wallet_address.slice(0, 8)}...` : "Pending"}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                      o.status === "completed" ? "bg-[#063B2A] text-[#00D884]" : "bg-[#B87916]/30 text-[#FFC247]"
                    }`}>
                      {o.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: USERS MANAGEMENT ================= */}
        {activeTab === "users" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">Users Database</h3>
                <p className="text-[11px] text-[#A6B8AE]">Search and manage user balances & referrals</p>
              </div>
            </div>

            {/* Search Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={searchUser}
                onChange={(e) => setSearchUser(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchData()}
                placeholder="Search Telegram ID, username..."
                className="flex-1 px-3 py-2 rounded-xl bg-[#21100F] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
              />
              <button
                onClick={fetchData}
                className="px-3.5 py-2 rounded-xl bg-[#301714] border border-[#71302A] text-xs font-bold text-white"
              >
                Search
              </button>
            </div>

            {/* Users List */}
            <div className="space-y-2.5">
              {usersList.map((u) => (
                <div
                  key={u.id}
                  className="p-3.5 rounded-2xl bg-[#21100F] border border-[#51201B] hover:border-[#71302A] flex items-center justify-between gap-3 transition-all"
                >
                  <div
                    onClick={() => handleInspectUser(u.id)}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{u.first_name || "User"} {u.last_name || ""}</span>
                      <span className="text-[10px] text-[#A6B8AE]">(@{u.username})</span>
                      {u.is_banned === 1 && (
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#421411] text-[#FF4D55] border border-[#FF4D55]/50 font-extrabold">
                          🚫 Banned
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[#A6B8AE] mt-0.5">
                      TG: <span className="font-mono text-white">{u.telegram_id}</span> • Ref: {u.referral_count}
                    </div>
                    <div className="text-[10px] text-[#FFC247] mt-0.5">
                      Country: {u.country_name || "Not joined"} • Streak: {u.streak}d
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-sm font-extrabold text-[#00D884]">
                      ${u.balance_usdt?.toFixed(2)} USDT
                      <span className="text-[10.5px] text-[#FFC247] font-bold ml-1.5">• {(u.points || 0).toLocaleString()} pts</span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 mt-1">
                      <button
                        onClick={() => handleInspectUser(u.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#0098EA]/20 border border-[#0098EA]/40 text-[10.5px] font-bold text-[#5AC8FA] hover:bg-[#0098EA]/30"
                      >
                        Activity ›
                      </button>
                      <button
                        onClick={() => setAdjustModal({ user: u, amount: "", points: "", reason: "" })}
                        className="px-2.5 py-1 rounded-lg bg-[#301714] border border-[#71302A] text-[10.5px] font-bold text-white hover:bg-[#421411]"
                      >
                        Adjust
                      </button>
                      <button
                        onClick={async () => {
                          const nextBan = u.is_banned === 1 ? 0 : 1;
                          if (!confirm(nextBan === 1 ? `Permanently BAN ${u.first_name || u.username}? They will be blocked and hidden from all leaderboards.` : `Unban ${u.first_name || u.username}?`)) return;
                          try {
                            const res = await fetch("/api/admin", {
                              method: "POST",
                              headers: getHeaders(),
                              body: JSON.stringify({
                                action: "ban_user",
                                sessionToken: sessionToken || undefined,
                                user_id: u.id,
                                is_banned: nextBan,
                              }),
                            });
                            const data = await res.json();
                            if (!data.ok) throw new Error(data.error);
                            showToast(data.message);
                            fetchData();
                          } catch (err: any) {
                            showToast(err.message, "error");
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border ${
                          u.is_banned === 1
                            ? "bg-[#063B2A] border-[#008F59] text-[#00D884]"
                            : "bg-[#421411] border-[#71302A] text-[#FF4D55] hover:bg-[#FF4D55] hover:text-white"
                        }`}
                      >
                        {u.is_banned === 1 ? "Unban" : "Ban"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB: ADMINS MANAGEMENT ================= */}
        {activeTab === "admins" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <span>🛡️</span>
                  <span>Admin & Team Management</span>
                </h3>
                <p className="text-[11px] text-[#A6B8AE]">
                  Master Admin is defined in code · Add & control Full Admins and Sub-Admins
                </p>
              </div>
              <button
                onClick={() => {
                  setAdminForm({ telegram_id: "", role: "admin", display_name: "" });
                  setIsAddingAdmin(!isAddingAdmin);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-bold text-xs shadow-md active:scale-95 flex items-center gap-1"
              >
                <span>{isAddingAdmin ? "✕ Cancel" : "+ Add Admin"}</span>
              </button>
            </div>

            {/* Add Admin Form */}
            {isAddingAdmin && (
              <form onSubmit={handleAddAdmin} className="p-4 rounded-2xl bg-[#2B100F] border border-[#00D884] space-y-3 shadow-xl animate-fadeUp">
                <div className="text-xs font-black text-[#FFC247] uppercase tracking-wide flex items-center gap-1.5">
                  <span>➕</span>
                  <span>Grant Admin Privileges</span>
                </div>

                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold flex items-center justify-between">
                    <span>Telegram ID (Numeric)</span>
                    <span className="text-[10px] text-[#FFC247] font-bold">Required</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={adminForm.telegram_id}
                    onChange={(e) => setAdminForm({ ...adminForm, telegram_id: e.target.value })}
                    placeholder="e.g. 123456789"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884] font-mono"
                  />
                  <p className="text-[10px] text-[#8E7573] mt-1">
                    Enter the user&apos;s numerical Telegram ID (available from @userinfobot or bot chat)
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold">Admin Role</label>
                    <select
                      value={adminForm.role}
                      onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value as any })}
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                    >
                      <option value="admin">Full Admin (Full Control)</option>
                      <option value="subadmin">Sub-Admin (Support / Tasks)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold">Display Label / Name</label>
                    <input
                      type="text"
                      value={adminForm.display_name}
                      onChange={(e) => setAdminForm({ ...adminForm, display_name: e.target.value })}
                      placeholder="e.g. Support Lead / Alex"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingAdmin || !adminForm.telegram_id.trim()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-xs shadow-lg active:scale-98 disabled:opacity-50"
                >
                  {isSubmittingAdmin ? "Granting Access..." : "Grant Admin Access"}
                </button>
              </form>
            )}

            {/* Admins List */}
            <div className="space-y-3">
              {adminsList.map((adm) => {
                const isMaster = adm.role === "master";

                return (
                  <div
                    key={adm.id || adm.telegram_id}
                    className={`p-3.5 rounded-2xl border transition-all ${
                      isMaster
                        ? "bg-gradient-to-r from-amber-950/40 via-[#21100F] to-[#140807] border-amber-500/60 shadow-[0_0_15px_rgba(245,158,11,0.2)]"
                        : "bg-[#21100F] border-[#51201B] hover:border-[#71302A]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar / Role Icon */}
                        <div
                          className={`w-11 h-11 rounded-[14px] flex items-center justify-center flex-shrink-0 text-xl border shadow-sm ${
                            isMaster
                              ? "bg-amber-950/60 border-amber-500/60"
                              : adm.role === "admin"
                              ? "bg-emerald-950/50 border-[#00D884]/40"
                              : "bg-sky-950/50 border-sky-500/40"
                          }`}
                        >
                          {isMaster ? "👑" : adm.role === "admin" ? "🛡️" : "🔑"}
                        </div>

                        {/* Admin Info */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-white truncate">
                              {adm.display_name || adm.username || `Admin #${adm.telegram_id}`}
                            </span>
                            <span
                              className={`text-[9.5px] uppercase px-2 py-0.5 rounded-full font-black tracking-wide border ${
                                isMaster
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm"
                                  : adm.role === "admin"
                                  ? "bg-[#063B2A] text-[#00D884] border-[#008F59]"
                                  : "bg-[#0C2A44] text-sky-300 border-sky-500/40"
                              }`}
                            >
                              {isMaster ? "MASTER ADMIN" : adm.role === "admin" ? "FULL ADMIN" : "SUB-ADMIN"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 mt-1 text-[11px] text-[#A6B8AE]">
                            <span className="font-mono text-white font-bold">ID: {adm.telegram_id}</span>
                            {adm.username && (
                              <span className="text-[#FFC247] font-semibold">@{adm.username}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {isMaster ? (
                          <span className="text-[10px] text-amber-400 font-extrabold px-2 py-1 rounded-lg bg-amber-950/50 border border-amber-500/30 flex items-center gap-1">
                            <span>🔒</span>
                            <span>Defined in Code</span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            {/* Role Toggle Selector */}
                            <select
                              value={adm.role}
                              onChange={(e) => handleUpdateAdminRole(adm.id, e.target.value)}
                              className="px-2 py-1 rounded-lg bg-[#140807] border border-[#51201B] text-[10.5px] font-bold text-white focus:outline-none focus:border-[#00D884] cursor-pointer"
                            >
                              <option value="admin">Full Admin</option>
                              <option value="subadmin">Sub-Admin</option>
                            </select>

                            {/* Revoke Access Button */}
                            <button
                              onClick={() => handleDeleteAdmin(adm.id, adm.display_name || adm.telegram_id)}
                              className="px-2.5 py-1 rounded-lg bg-[#301714] border border-[#71302A] text-[#FF4D55] hover:bg-[#421411] hover:border-[#FF4D55] text-[10.5px] font-bold active:scale-95 transition-all flex items-center gap-1"
                              title="Revoke Admin Access"
                            >
                              <span>🗑️</span>
                              <span>Revoke</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#301714] flex items-center justify-between text-[10px] text-[#8E7573]">
                      <span>Added by: <strong className="text-[#A6B8AE]">{adm.added_by || "System"}</strong></span>
                      {adm.created_at && <span>{new Date(adm.created_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 5: BROADCAST ================= */}
        {activeTab === "broadcast" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">Broadcast Announcement</h3>
                <p className="text-[11px] text-[#A6B8AE]">Send Telegram messages to all registered users via @ChristmasWalletBot</p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-[#21100F] border border-[#51201B] text-right">
                <div className="text-[9px] text-[#8E7573] font-bold uppercase tracking-wider">Audience</div>
                <div className="text-xs font-black text-[#00D884]">
                  {broadcastTargetGuild === "all"
                    ? (broadcastRecipients !== null ? `${broadcastRecipients} Users` : "Loading...")
                    : `${broadcastGuilds.find((g) => g.code === broadcastTargetGuild)?.members ?? 0} Guild Members`}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#21100F] border border-[#51201B] space-y-3.5">
              {/* Target Audience: All Users vs Specific Ranked Guild */}
              <div className="p-3 rounded-xl bg-[#140807] border border-[#51201B] space-y-2">
                <label className="text-[11px] text-[#A6B8AE] font-semibold flex items-center justify-between">
                  <span>🎯 Target Audience (All Users or Specific Guild)</span>
                  <span className="text-[10px] text-[#FFC247] font-bold">Ranked by Pts &amp; Members</span>
                </label>
                <select
                  value={broadcastTargetGuild}
                  onChange={(e) => {
                    const code = e.target.value;
                    setBroadcastTargetGuild(code);
                    if (code !== "all") {
                      const g = broadcastGuilds.find((x) => x.code === code);
                      setModTemplate((m) => ({ ...m, modName: getModeratorForRank(g?.rank) }));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0808] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                >
                  <option value="all">🌍 All Registered Users ({broadcastRecipients ?? 0} users)</option>
                  {broadcastGuilds.map((g) => (
                    <option key={g.code} value={g.code}>
                      #{g.rank} {g.name} — {g.members} members · {g.points.toLocaleString()} pts (Mod: {getModeratorForRank(g.rank)})
                    </option>
                  ))}
                </select>
              </div>
              {/* Quick Template Chips */}
              <div>
                <label className="text-[10px] text-[#8E7573] font-bold uppercase tracking-wider block mb-1.5">
                  Quick Announcement Templates:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBroadcastText(
                        "🎁 <b>Merry Christmas, Miners!</b>\n\n" +
                        "Daily USDT mining rates have increased! Open your Christmas Wallet now to claim your holiday gift and boost your balance.\n\n" +
                        "⚡ Tap the button below to claim now!"
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#140807] border border-[#51201B] text-[10.5px] font-bold text-[#A6B8AE] hover:text-[#FFC247] hover:border-[#FFC247] transition-all"
                  >
                    🎁 Holiday Gift
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBroadcastText(
                        "🔥 <b>Don't Lose Your Streak!</b>\n\n" +
                        "Log in to Christmas Wallet today to claim your daily USDT and stay on track for the <b>Day 7 Giant Bonus</b>!\n\n" +
                        "⏰ Don't let your streak reset to Day 1."
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#140807] border border-[#51201B] text-[10.5px] font-bold text-[#A6B8AE] hover:text-[#FFC247] hover:border-[#FFC247] transition-all"
                  >
                    🔥 Streak Reminder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBroadcastText(
                        "⚡ <b>New USDT Tasks Added!</b>\n\n" +
                        "Brand new partner reward tasks have just launched. Complete short tasks and ads to earn instant USDT directly to your wallet!\n\n" +
                        "💰 Open the app and start earning now!"
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#140807] border border-[#51201B] text-[10.5px] font-bold text-[#A6B8AE] hover:text-[#FFC247] hover:border-[#FFC247] transition-all"
                  >
                    ⚡ New Tasks Live
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const selectedGuild = broadcastTargetGuild !== "all"
                        ? broadcastGuilds.find((g) => g.code === broadcastTargetGuild)
                        : null;
                      const autoMod = selectedGuild ? getModeratorForRank(selectedGuild.rank) : (modTemplate.modName.trim() || GUILD_MODERATORS[0]);
                      const code = modTemplate.promoCode.trim() || "PROMOCODE";
                      const reward = modTemplate.rewardAmount.trim() || "0.50 USDT";
                      setModTemplate((m) => ({ ...m, modName: autoMod }));
                      setShowModTemplateBuilder((v) => !v);
                      setBroadcastText(
                        `👋 <b>Hello! I am ${autoMod}, your Guild Moderator.</b> 👑\n\n` +
                        `Based on your weekly performance in the <b>Guild</b>, we are directly rewarding all <b>Guild members</b> with an exclusive Promo Code! 🎁\n\n` +
                        `🏷️ <b>Promo Code:</b> <code>${code}</code>\n` +
                        `💰 <b>Reward:</b> +${reward}\n\n` +
                        `👇 <b>How to Claim:</b>\n` +
                        `Send <code>/claim ${code}</code> right here in @ChristmasWalletBot to claim your reward! 🚀`
                      );
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition-all ${
                      showModTemplateBuilder
                        ? "bg-[#063B2A] border-[#00D884] text-[#00D884]"
                        : "bg-[#140807] border-[#51201B] text-[#A6B8AE] hover:text-[#00D884] hover:border-[#00D884]"
                    }`}
                  >
                    👑 Guild Mod Promo
                  </button>
                </div>

                {showModTemplateBuilder && (
                  <div className="mt-2.5 p-3 rounded-xl bg-[#140807] border border-[#00D884]/40 space-y-2">
                    <div className="text-[10.5px] font-bold text-[#00D884]">
                      👑 Customize Guild Moderator Promo Message
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-[#A6B8AE] font-semibold block mb-1">Moderator Name</label>
                        <input
                          type="text"
                          value={modTemplate.modName}
                          onChange={(e) => setModTemplate((m) => ({ ...m, modName: e.target.value }))}
                          placeholder="Elena"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0808] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#A6B8AE] font-semibold block mb-1">Promo Code</label>
                        <input
                          type="text"
                          value={modTemplate.promoCode}
                          onChange={(e) => setModTemplate((m) => ({ ...m, promoCode: e.target.value.toUpperCase() }))}
                          placeholder="e.g. GUILD50"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0808] border border-[#51201B] text-xs text-white font-mono uppercase focus:outline-none focus:border-[#00D884]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#A6B8AE] font-semibold block mb-1">Reward Amount</label>
                        <input
                          type="text"
                          value={modTemplate.rewardAmount}
                          onChange={(e) => setModTemplate((m) => ({ ...m, rewardAmount: e.target.value }))}
                          placeholder="0.50 USDT"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0808] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const code = modTemplate.promoCode.trim() || "PROMOCODE";
                        const reward = modTemplate.rewardAmount.trim() || "0.50 USDT";
                        const mod = modTemplate.modName.trim() || GUILD_MODERATORS[0];
                        setBroadcastText(
                          `👋 <b>Hello! I am ${mod}, your Guild Moderator.</b> 👑\n\n` +
                          `Based on your weekly performance in the <b>Guild</b>, we are directly rewarding all <b>Guild members</b> with an exclusive Promo Code! 🎁\n\n` +
                          `🏷️ <b>Promo Code:</b> <code>${code}</code>\n` +
                          `💰 <b>Reward:</b> +${reward}\n\n` +
                          `👇 <b>How to Claim:</b>\n` +
                          `Send <code>/claim ${code}</code> right here in @ChristmasWalletBot to claim your reward! 🚀`
                        );
                      }}
                      className="w-full py-1.5 rounded-lg bg-[#063B2A] border border-[#00D884] text-[#00D884] text-[11px] font-extrabold active:scale-98"
                    >
                      ✨ Apply to Message Below
                    </button>
                  </div>
                )}
              </div>

              {/* Optional Photo URL */}
              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold flex items-center justify-between">
                  <span>Banner Photo URL (Optional)</span>
                  <span className="text-[10px] text-[#8E7573]">Direct Image Link (.png, .jpg, .webp)</span>
                </label>
                <input
                  type="url"
                  value={broadcastPhotoUrl}
                  onChange={(e) => setBroadcastPhotoUrl(e.target.value)}
                  placeholder="https://example.com/banner.png"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                />
              </div>

              {/* Message Content */}
              <div>
                <label className="text-[11px] text-[#A6B8AE] font-semibold flex items-center justify-between">
                  <span>Message Content (HTML Supported)</span>
                  <span className="text-[10px] text-[#8E7573]">&lt;b&gt;, &lt;i&gt;, &lt;a href="..."&gt;</span>
                </label>
                <textarea
                  rows={6}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder="🎁 <b>Merry Christmas!</b>&#10;We have added brand new daily tasks with higher USDT rewards. Complete them now!"
                  className="w-full mt-1 p-3 rounded-xl bg-[#140807] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884] font-mono leading-relaxed"
                />
              </div>

              {/* Live Preview */}
              {(broadcastText || broadcastPhotoUrl) && (
                <div className="p-3.5 rounded-xl bg-[#140807] border border-[#301714] space-y-2">
                  <div className="text-[10px] text-[#A6B8AE] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <span>👁️</span>
                    <span>Live Telegram Message Preview:</span>
                  </div>
                  {broadcastPhotoUrl && (
                    <div className="rounded-lg overflow-hidden border border-[#51201B] max-h-48 bg-[#0B0808] flex items-center justify-center">
                      <img
                        src={broadcastPhotoUrl}
                        alt="Broadcast Banner Preview"
                        className="max-h-48 w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                        }}
                      />
                    </div>
                  )}
                  {broadcastText && (
                    <div
                      className="text-xs text-white whitespace-pre-wrap leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: broadcastText }}
                    />
                  )}
                  <div className="pt-2">
                    <div className="w-full py-1.5 rounded-lg bg-[#21100F] border border-[#51201B] text-[10px] text-center font-bold text-[#00D884]">
                      🚀 Open Christmas Wallet
                    </div>
                  </div>
                </div>
              )}

              {/* Send Button */}
              <button
                onClick={handleBroadcast}
                disabled={isBroadcasting || !broadcastText.trim()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D71920] to-[#9F1018] text-white font-extrabold text-xs shadow-lg active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2 transition-all shadow-[0_4px_15px_rgba(215,25,32,0.3)]"
              >
                {isBroadcasting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Delivering Broadcast to All Users...</span>
                  </>
                ) : (
                  <>
                    <span>📢</span>
                    <span>Send Announcement to All Users</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB: PROMO CODES ================= */}
        {activeTab === "promos" && (
          <div className="space-y-4 animate-fadeUp">
            <div className="p-4 rounded-2xl bg-[#21100F] border border-[#51201B] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-white">🎟️ Generate Promo Code</h3>
                  <p className="text-[11px] text-[#A6B8AE]">
                    Users claim via <code className="text-[#00D884]">/claim CODE</code> in the Telegram bot. Expires automatically after reaching max claims.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Promo Code</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={promoForm.code}
                      onChange={(e) => setPromoForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="e.g. XMAS50"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white font-mono uppercase focus:outline-none focus:border-[#00D884]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const rand = "XMAS" + Math.random().toString(36).substring(2, 7).toUpperCase();
                        setPromoForm((p) => ({ ...p, code: rand }));
                      }}
                      className="px-2.5 py-2 rounded-xl bg-[#301714] border border-[#71302A] text-[11px] font-bold text-[#FFC247] hover:text-white active:scale-95"
                    >
                      🎲 Random
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">USDT</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={promoForm.reward_usdt}
                      onChange={(e) => setPromoForm((p) => ({ ...p, reward_usdt: e.target.value }))}
                      placeholder="0.50"
                      className="w-full px-2.5 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Points</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={promoForm.reward_points}
                      onChange={(e) => setPromoForm((p) => ({ ...p, reward_points: e.target.value }))}
                      placeholder="0"
                      className="w-full px-2.5 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#A6B8AE] font-semibold block mb-1">Max Users</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={promoForm.max_claims}
                      onChange={(e) => setPromoForm((p) => ({ ...p, max_claims: e.target.value }))}
                      placeholder="50"
                      className="w-full px-2.5 py-2 rounded-xl bg-[#100706] border border-[#51201B] text-xs text-white focus:outline-none focus:border-[#00D884]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isCreatingPromo || !promoForm.code.trim()}
                onClick={async () => {
                  setIsCreatingPromo(true);
                  try {
                    const res = await fetch("/api/admin", {
                      method: "POST",
                      headers: getHeaders(),
                      body: JSON.stringify({
                        action: "create_promo",
                        sessionToken: sessionToken || undefined,
                        code: promoForm.code.trim(),
                        reward_usdt: parseFloat(promoForm.reward_usdt) || 0,
                        reward_points: parseInt(promoForm.reward_points, 10) || 0,
                        max_claims: parseInt(promoForm.max_claims, 10) || 50,
                      }),
                    });
                    const data = await res.json();
                    if (!data.ok) throw new Error(data.error);
                    showToast(data.message || "Promo created!");
                    setPromoForm({ code: "", reward_usdt: "0.50", reward_points: "0", max_claims: "50" });
                    fetchData();
                  } catch (err: any) {
                    showToast(err.message, "error");
                  } finally {
                    setIsCreatingPromo(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00D884] to-[#008F59] text-[#041A11] font-extrabold text-xs shadow-md active:scale-98 disabled:opacity-50"
              >
                {isCreatingPromo ? "Creating..." : "🎟️ Create Promo Code"}
              </button>
            </div>

            <div className="space-y-2.5">
              {promosList.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#21100F] border border-[#51201B] text-center text-xs text-[#A6B8AE]">
                  No promo codes created yet. Create one above!
                </div>
              ) : (
                promosList.map((p) => {
                  const isExpired = p.used_count >= p.max_claims;
                  const pct = Math.min(100, Math.round((p.used_count / Math.max(1, p.max_claims)) * 100));
                  return (
                    <div key={p.id} className="p-3.5 rounded-2xl bg-[#21100F] border border-[#51201B] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black font-mono text-white tracking-wider">{p.code}</span>
                            {isExpired ? (
                              <span className="text-[9px] uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-extrabold">
                                Expired ({p.used_count}/{p.max_claims})
                              </span>
                            ) : p.is_active === 0 ? (
                              <span className="text-[9px] uppercase px-2 py-0.5 rounded bg-[#3A1412] text-[#FF4D55] border border-[#71302A] font-extrabold">
                                Disabled
                              </span>
                            ) : (
                              <span className="text-[9px] uppercase px-2 py-0.5 rounded bg-[#063B2A] text-[#00D884] border border-[#008F59] font-extrabold">
                                Active ({p.used_count}/{p.max_claims})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#A6B8AE] mt-0.5">
                            Command: <code className="text-sky-300">/claim {p.code}</code>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-extrabold text-[#00D884]">+{Number(p.reward_usdt).toFixed(2)} USDT</div>
                          {Number(p.reward_points) > 0 && (
                            <div className="text-[10px] text-[#FFC247] font-semibold">+{p.reward_points} pts</div>
                          )}
                        </div>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-[#100706] overflow-hidden">
                        <div
                          className={`h-full transition-all ${isExpired ? "bg-amber-400" : "bg-[#00D884]"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`/claim ${p.code}`);
                            showToast(`Copied "/claim ${p.code}"`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#140807] border border-[#51201B] text-sky-300 font-bold hover:border-sky-400"
                        >
                          📋 Copy /claim
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch("/api/admin", {
                                  method: "POST",
                                  headers: getHeaders(),
                                  body: JSON.stringify({
                                    action: "toggle_promo",
                                    sessionToken: sessionToken || undefined,
                                    id: p.id,
                                    is_active: p.is_active === 0 ? 1 : 0,
                                  }),
                                });
                                const data = await res.json();
                                if (!data.ok) throw new Error(data.error);
                                fetchData();
                              } catch (err: any) {
                                showToast(err.message, "error");
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#301714] text-xs font-bold text-[#A6B8AE] hover:text-white border border-[#51201B]"
                          >
                            {p.is_active === 0 ? "Enable" : "Disable"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch("/api/admin", {
                                  method: "POST",
                                  headers: getHeaders(),
                                  body: JSON.stringify({
                                    action: "delete_promo",
                                    sessionToken: sessionToken || undefined,
                                    id: p.id,
                                  }),
                                });
                                const data = await res.json();
                                if (!data.ok) throw new Error(data.error);
                                showToast("Promo deleted");
                                fetchData();
                              } catch (err: any) {
                                showToast(err.message, "error");
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#421411] text-xs font-bold text-[#FF4D55] hover:bg-[#FF4D55] hover:text-white"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
