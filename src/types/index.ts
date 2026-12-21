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
  ton_wallet?: string | null;
  evm_wallet?: string | null;
  campaign_points?: number;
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
  ton_withdraw_fee?: number;
  referral_reward_usdt: number;
  referral_reward_points?: number;
  welcome_bonus_usdt?: number;
  prize_pool_usdt?: number;
  withdrawals_enabled?: boolean;
  campaign_withdrawals_enabled?: boolean;
  withdraw_window_ends_at?: number | null;
  withdraw_paused_message?: string;
  admin_ton_wallet?: string;
  admin_evm_wallet?: string;
  ton_price_usd?: number;
  startup_notice_enabled?: boolean;
  startup_notice_title?: string;
  startup_notice_body?: string;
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

export type TaskMode = 'link' | 'join' | 'ad' | 'popup' | 'referral' | 'manual' | 'guild' | 'social_verify';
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
  max_ads?: number;
  links_done?: number;
  links_total?: number;
  progress?: number;
  need?: number;
  reset_in?: number; // seconds
  is_system?: number;
  is_active?: number;
  is_mandatory?: number;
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
  fee_paid_usdt?: number;
  fee_tx_hash?: string;
  fee_network?: string;
  note?: string;
}

export interface NFTItem {
  id: number;
  title: string;
  description: string;
  image_url: string;
  price_ton: number;
  price_usdt: number;
  rarity: string;
  max_supply: number;
  minted_count: number;
  is_active: number;
  created_at?: string;
}

export interface UserNFT {
  id: number;
  user_id: number;
  nft_id: number;
  order_id: string;
  title: string;
  description: string;
  image_url: string;
  rarity: string;
  purchase_price: number;
  currency: string;
  network: string;
  tx_hash: string;
  wallet_address: string;
  purchased_at: string;
}

export interface NFTOwnerEntry {
  user_id: number;
  name: string;
  username?: string;
  country_code?: string | null;
  nft_count: number;
  total_spent_usdt: number;
  nfts: { id: number; title: string; image_url: string; rarity: string }[];
  is_me: boolean;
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

export type TabId = 'home' | 'tasks' | 'country' | 'refer' | 'withdraw' | 'nft';

