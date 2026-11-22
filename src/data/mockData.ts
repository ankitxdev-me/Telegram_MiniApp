import {
  User,
  Settings,
  TaskCategory,
  DailyCheckin,
  Task,
  Country,
  Transaction,
  Withdrawal,
  LeaderboardEntry,
  GuildMember,
} from "@/types";

export const initialUser: User = {
  id: 0,
  telegram_id: 0,
  first_name: "User",
  last_name: "",
  username: "user",
  balance_usdt: 2.0,
  referral_link: "https://t.me/ChristmasWalletBot",
  country: null,
};

export const initialSettings: Settings = {
  min_withdraw: 15.0,
  withdraw_fee: 0.0,
  referral_reward_usdt: 0.5,
  welcome_bonus_usdt: 2.0,
  prize_pool_usdt: 50000.0,
};

export const initialCategories: TaskCategory[] = [
  { code: "all", title: "All Tasks", icon: "task_special" },
  { code: "daily", title: "Daily", icon: "task_daily" },
  { code: "special", title: "Special", icon: "task_special" },
  { code: "partner", title: "Partner", icon: "task_special" },
  { code: "social", title: "Social", icon: "task_special" },
];

export const initialCheckin: DailyCheckin = {
  streak: 0,
  completed_days: 0,
  checked_today: false,
  reward_usdt: 0.2,
  reward_points: 5,
  day7_reward_usdt: 2.0,
};

export const initialTasks: Task[] = [
  {
    id: 101,
    category: "daily",
    title: "Follow Official Telegram Channel",
    reward_usdt: 0.25,
    reward_points: 5,
    mode: "link",
    state: "available",
    url: "https://t.me/ChristmasWalletBot",
    description: "Join our official media channel for updates",
    links_total: 1,
    links_done: 0,
  },
  {
    id: 102,
    category: "daily",
    title: "Follow & Retweet on X",
    reward_usdt: 0.3,
    reward_points: 5,
    mode: "link",
    state: "available",
    url: "https://x.com",
    description: "Support us on X (Twitter)",
    links_total: 1,
    links_done: 0,
  },
  {
    id: 103,
    category: "daily",
    title: "Watch Short Ads",
    reward_usdt: 0.1,
    reward_points: 5,
    mode: "ad",
    state: "available",
    description: "Watch short video ads to earn unlimited USDT",
    ads_done: 0,
  },
  {
    id: 104,
    category: "special",
    title: "Join Country Guild",
    reward_usdt: 0.5,
    reward_points: 5,
    mode: "link",
    state: "available",
    description: "Choose your country to earn guild points",
    links_total: 1,
    links_done: 0,
  },
  {
    id: 105,
    category: "partner",
    title: "Visit Sponsors",
    reward_usdt: 0.2,
    reward_points: 5,
    mode: "popup",
    state: "available",
    description: "Visit sponsor partner offer to earn rewards instantly",
    ads_done: 0,
  },
  {
    id: 106,
    category: "daily",
    title: "Watch Video Ads",
    reward_usdt: 0.2,
    reward_points: 5,
    mode: "ad",
    state: "available",
    description: "Watch sponsored video ads to earn 0.20 USDT",
    ads_done: 0,
  },
];

import { WORLD_COUNTRIES } from "./worldCountries";

export const initialCountries: Country[] = WORLD_COUNTRIES.map((c, idx) => ({
  code: c.code,
  name: c.name,
  rank: idx + 1,
  members: 0,
  points: 0,
}));

export const initialGuildMembers: GuildMember[] = [];

export const initialTransactions: Transaction[] = [];

export const initialWithdrawals: Withdrawal[] = [];

export const initialReferralStats = {
  referral_count: 0,
  referral_earned: 0.0,
  referral_pending: 0,
};

export const initialGlobalLeaderboard: LeaderboardEntry[] = [];

export const initialCountryLeaderboard: LeaderboardEntry[] = [];
