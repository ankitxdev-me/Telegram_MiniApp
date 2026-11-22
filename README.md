# 🎄 Christmas Wallet — Telegram Mini App (USDT Rewards Platform)

> **Role:** Full-Stack Developer (Freelance Showcase)  
> **Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Supabase (PostgreSQL), Telegram Bot API  
> **Infrastructure:** Render (Web Service), Supabase Cloud, Cloudflare Edge CDN, cron-job.org  
> **License:** MIT  

---

## 📌 Project Overview
A production-grade, gamified Web3-style **Telegram Mini App** designed for viral user acquisition, daily community retention, and revenue generation through mobile rewarded ads. Users earn real USDT, represent their country in guild leaderboards, complete partner tasks, and withdraw funds directly to their BEP-20 Trust Wallets or MetaMask.

Engineered with a **\$0/month high-availability cloud architecture** capable of handling thousands of concurrent users with sub-second response times.

---

## 🚀 Key Features

### 1. Gamification & Retention Engine
- **Welcome Bonus & 7-Day Streaks**: Instant registration rewards and progressive daily check-in bonuses with streak resets.
- **Country Guild Wars**: Real-time national competition across 197 countries where user activities earn points for their country's global ranking.
- **Viral Referral System**: Dynamic referral links (`t.me/Bot?start=ref_123`) with automated referrer notifications and verification gating.

### 2. Monetization & Ad Integration
- **Monetag SDK Integration**: Rewarded Interstitials and Rewarded Popups with server-side validation and rate limiting.
- **Partner & Social Tasks**: Native integration for Telegram channel verification, YouTube subscriptions, and X (Twitter) follows.

### 3. Financial & Crypto Infrastructure
- **BEP-20 Crypto Withdrawals**: Automatic format validation for Binance Smart Chain / Trust Wallet addresses with fee calculation.
- **Real-Time Transaction Ledger**: Immutable logging for reward distributions, daily check-ins, tasks, and withdrawal history.

### 4. Admin Control Panel & Operations CMS
- **Live Dynamic Settings**: Real-time admin dashboard allowing instant updates to bonus amounts, referral rewards, minimum withdrawal limits, and prize pool numbers.
- **In-Bot Broadcast Suite**: Admin `/broadcast` command supporting text announcements, direct photo uploads with captions, and embedded Mini App launch buttons to all registered users.

---

## 🏗️ High-Performance \$0 Production Architecture

```
[ Telegram User ]
       │
       ▼
[ Cloudflare CDN & Edge Shield ]  (DDoS defense, SSL, 0-CPU static caching)
       │
       ▼
[ Render Web Service (Next.js) ]  (App UI, REST APIs, & Serverless Telegram Webhook)
       │
       ├──► [ Supabase PostgreSQL ]  (Persistent cloud DB for balances & tasks)
       │
       ▲
[ cron-job.org Keep-Alive ]       (Pings /api/health every 10 min for 0s cold start)
```

- **Serverless Telegram Webhook**: Bot handlers run directly inside Next.js API routes (`/api/telegram`), completely eliminating the cost and maintenance of standalone bot worker servers.
- **Edge Asset Caching**: Static chunks and compressed WebP assets are served directly from Cloudflare's nearest edge datacenter (94% file weight reduction), keeping server CPU load near zero.
- **Keep-Alive Automation**: Automated 10-minute health-check pings to `/api/health` prevent free-tier instances from spinning down.

---

## 🛠️ Tech Stack & Dependencies

- **Frontend**: Next.js 15.1, React 19, Tailwind CSS, Lucide React Icons
- **Backend**: Next.js App Router API Routes, Node.js runtime
- **Database**: Supabase PostgreSQL (`pg` connection pool with SSL)
- **APIs**: Telegram Bot API (Webhook & Long Polling support), Monetag Ads SDK
- **Asset Optimization**: WebP image compression with Sharp

---

## 🚦 Getting Started Locally

### 1. Clone the repository
```bash
git clone https://github.com/ankitxdev-me/Telegram_MiniApp.git
cd Telegram_MiniApp
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

```env
NEXT_PUBLIC_MONETAG_ZONE=12319636
DATABASE_URL=postgresql://postgres:yourpassword@db.yourinstance.supabase.co:5432/postgres
BOT_TOKEN=your_telegram_bot_token
NEXT_PUBLIC_APP_URL=https://your-domain.onrender.com
```

### 4. Seed the Database
Initialize Supabase tables and seed country list:
```bash
node scripts/init-supabase.js
node scripts/seed-countries.js
```

### 5. Run development server
```bash
npm run dev
```

---

## 🚀 Deployment (Render)

1. Connect your repository to **Render** as a **Web Service**.
2. Set Build Command: `npm install && npm run build`
3. Set Start Command: `npm run start`
4. Add your `DATABASE_URL`, `BOT_TOKEN`, and `NEXT_PUBLIC_MONETAG_ZONE` under Environment Variables.
5. Set Telegram Webhook:
   ```bash
   node scripts/set-webhook.js https://your-app.onrender.com
   ```
   *(Or open in browser: `https://your-app.onrender.com/api/telegram?action=setWebhook`)*
6. Set Keep-Alive on [cron-job.org](https://cron-job.org) targeting `https://your-app.onrender.com/api/health` every 10 minutes.

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
