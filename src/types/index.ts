export interface User {
  id: number;
  telegram_id: number;
  first_name: string;
  last_name: string;
  username: string;
  balance_usdt: number;
  referral_link: string;
  country: Country | null;
  is_admin?: boolean;
}

export interface Country {
  code: string;
  name: string;
  rank: number;
  members: number;
  points: number;
}

export interface Settings {
  min_withdraw: number;
  withdraw_fee: number;
  referral_reward_usdt: number;
  welcome_bonus_usdt?: number;
  prize_pool_usdt?: number;
}

export interface TaskCategory {
  code: string;
  title: string;
  icon: string;
}

export interface DailyCheckin {
  streak: number;
  completed_days: number;
  checked_today: boolean;
  reward_usdt: number;
  reward_points: number;
  day7_reward_usdt?: number;
}

export interface StreakConfig {
  daily_reward_usdt: number;
  day7_reward_usdt: number;
  reward_points: number;
}

export type TaskMode = 'link' | 'join' | 'ad' | 'popup' | 'adsgram' | 'referral' | 'manual' | 'guild';
export type TaskState = 'available' | 'pending' | 'review' | 'cooldown' | 'done';

export interface Task {
  id: number;
  category: string;
  title: string;
  reward_usdt: number;
  reward_points?: number;
  mode: TaskMode;
  state: TaskState;
  url?: string;
  description?: string;
  ads_done?: number;
  ads_max?: number;
  links_done?: number;
  links_total?: number;
  progress?: number;
  need?: number;
  reset_in?: number; // seconds
  is_system?: number;
  is_active?: number;
}

export interface Transaction {
  id?: string;
  type: 'task_reward' | 'checkin_reward' | 'referral_reward' | 'admin_adjustment' | 'withdrawal_debit' | 'withdrawal_refund';
  amount_usdt: number;
  description?: string;
  created_at: string;
}

export interface Withdrawal {
  id?: string;
  amount_usdt: number;
  send_usdt: number;
  wallet: string;
  status: 'pending' | 'processing' | 'completed' | 'rejected' | 'cancelled';
  created_at: string;
  tx_hash?: string;
  note?: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  country_code: string;
  referrals: number;
  earned_usdt: number;
  is_me: boolean;
}

export interface GuildMember {
  name: string;
  points: number;
  rank: number;
  is_me: boolean;
}

export type TabId = 'home' | 'tasks' | 'country' | 'refer' | 'withdraw';

