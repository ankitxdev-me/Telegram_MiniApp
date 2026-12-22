import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabasePool, ensureSchema } from "@/lib/supabaseDb";

export const dynamic = "force-dynamic";

const PROMO_LINKS: Record<number, string> = {
  1: "https://uplcm.com/4/12543326",
  2: "https://uplcm.com/4/12543323",
  3: "https://uplcm.com/4/12543325",
  4: "https://uplcm.com/4/12543327",
};

const REWARD_USDT = 2.0;

function isValidPromoSig(telegramId: string, slot: number, sig: string): boolean {
  const candidates = [
    process.env.BOT_TOKEN,
    process.env.ADMIN_SECRET_KEY,
    "cw-promo-secret",
  ].filter(Boolean) as string[];
  return candidates.some((secret) => {
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${telegramId}:${slot}`)
      .digest("hex")
      .slice(0, 16);
    return expected === sig;
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tid = String(url.searchParams.get("tid") || "").trim();
  const slot = Number(url.searchParams.get("slot") || 0);
  const sig = String(url.searchParams.get("sig") || "").trim();

  const targetUrl = PROMO_LINKS[slot];
  if (!tid || !targetUrl || !isValidPromoSig(tid, slot, sig)) {
    return new NextResponse("Invalid or expired bonus task link.", { status: 400 });
  }

  await ensureSchema();
  const pool = getSupabasePool();
  const client = await pool.connect();
  let awarded = false;
  let alreadyClaimed = false;
  let newBalance = 0;

  try {
    await client.query("BEGIN");
    const userRes = await client.query(
      "SELECT id, balance_usdt FROM users WHERE telegram_id = $1 FOR UPDATE",
      [tid]
    );
    if (userRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return new NextResponse("User not found.", { status: 404 });
    }
    const userId = Number(userRes.rows[0].id);
    const desc = `Moderator Bonus Task #${slot}`;

    const dupRes = await client.query(
      "SELECT 1 FROM transactions WHERE user_id = $1 AND type = 'promo_bonus' AND description = $2 LIMIT 1",
      [userId, desc]
    );
    if (dupRes.rows.length > 0) {
      alreadyClaimed = true;
      newBalance = Number(userRes.rows[0].balance_usdt);
    } else {
      const updRes = await client.query(
        "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2 RETURNING balance_usdt",
        [REWARD_USDT, userId]
      );
      newBalance = Number(updRes.rows[0].balance_usdt);
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await client.query(
        "INSERT INTO transactions (id, user_id, type, amount_usdt, description) VALUES ($1, $2, 'promo_bonus', $3, $4)",
        [txId, userId, REWARD_USDT, desc]
      );
      awarded = true;
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  if (alreadyClaimed) {
    const blockedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Bonus Task #${slot} Already Claimed</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b0404; color:#fff; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; text-align:center; }
    .card { background:#1a0b0a; border:1px solid #51201B; border-radius:20px; padding:28px 22px; max-width:360px; width:100%; box-shadow:0 12px 32px rgba(0,0,0,0.5); }
    h2 { margin:0 0 8px; font-size:18px; color:#FF6B73; }
    p { margin:0; font-size:13.5px; color:#c8b6b3; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>🔒 Already Claimed</h2>
    <p>Bonus Task #${slot} can only be completed once. Your +$${REWARD_USDT.toFixed(2)} USDT reward was already added to your wallet.</p>
  </div>
</body>
</html>`;
    return new NextResponse(blockedHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (awarded && process.env.BOT_TOKEN) {
    await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: tid,
        text: `✅ <b>Your amount is received! (+$${REWARD_USDT.toFixed(2)} USDT)</b>\n\nBonus Task #${slot} completed and added to your wallet.\n💰 <b>New Balance:</b> $${newBalance.toFixed(2)} USDT${newBalance >= 15 ? "\n\n🎉 You crossed $15.00 USDT! You can now go to the Withdraw tab and withdraw!" : ""}`,
        parse_mode: "HTML",
      }),
    }).catch(() => {});
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta http-equiv="refresh" content="2;url=${targetUrl}" />
  <title>Bonus Task #${slot} Credited!</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b0404; color:#fff; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; text-align:center; }
    .card { background:#1a0b0a; border:1px solid #00D884; border-radius:20px; padding:28px 22px; max-width:360px; width:100%; box-shadow:0 12px 32px rgba(0,0,0,0.5); }
    h2 { margin:0 0 8px; font-size:18px; color:#00D884; }
    p { margin:0 0 14px; font-size:13.5px; color:#c8b6b3; line-height:1.5; }
    a { display:inline-block; padding:10px 18px; border-radius:12px; background:#00D884; color:#041A11; font-weight:800; font-size:13px; text-decoration:none; }
  </style>
</head>
<body>
  <div class="card">
    <h2>✅ +$${REWARD_USDT.toFixed(2)} USDT Added!</h2>
    <p>Your amount is received. New Balance: <b>$${newBalance.toFixed(2)} USDT</b>.<br/>Opening sponsor page...</p>
    <a href="${targetUrl}">Continue to Sponsor</a>
  </div>
  <script>
    setTimeout(function() { window.location.replace(${JSON.stringify(targetUrl)}); }, 1500);
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
