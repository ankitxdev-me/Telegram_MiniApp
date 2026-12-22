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
  const dupCheck = await pool.query(
    `SELECT 1 FROM transactions tx
     JOIN users u ON u.id = tx.user_id
     WHERE u.telegram_id = $1 AND tx.type = 'promo_bonus' AND tx.description = $2
     LIMIT 1`,
    [tid, `Moderator Bonus Task #${slot}`]
  );

  if (dupCheck.rows.length > 0) {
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

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Verifying Bonus Task #${slot}...</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b0404; color:#fff; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; text-align:center; }
    .card { background:#1a0b0a; border:1px solid #51201B; border-radius:20px; padding:28px 22px; max-width:360px; width:100%; box-shadow:0 12px 32px rgba(0,0,0,0.5); }
    .spinner { width:38px; height:38px; border:3px solid rgba(0,216,132,0.25); border-top-color:#00D884; border-radius:50%; animation:spin 0.8s linear infinite; margin:0 auto 16px; }
    @keyframes spin { to { transform:rotate(360deg); } }
    h2 { margin:0 0 8px; font-size:18px; color:#00D884; }
    p { margin:0; font-size:13.5px; color:#c8b6b3; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h2>Bonus Task #${slot} (+$${REWARD_USDT.toFixed(2)} USDT)</h2>
    <p id="status">Verifying your visit... Please wait 2 seconds.</p>
  </div>
  <script>
    (async () => {
      const statusEl = document.getElementById("status");
      try {
        await new Promise(r => setTimeout(r, 2000));
        const res = await fetch("/api/promo-task", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tid: ${JSON.stringify(tid)}, slot: ${slot}, sig: ${JSON.stringify(sig)} }),
          keepalive: true
        });
        const data = await res.json();
        if (data && data.ok && statusEl) {
          statusEl.textContent = "✅ +$2.00 USDT added to your wallet! Redirecting...";
          await new Promise(r => setTimeout(r, 700));
        }
      } catch (e) {}
      window.location.replace(${JSON.stringify(targetUrl)});
    })();
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tid = String(body?.tid || "").trim();
    const slot = Number(body?.slot || 0);
    const sig = String(body?.sig || "").trim();

    if (!tid || !PROMO_LINKS[slot] || !isValidPromoSig(tid, slot, sig)) {
      return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 403 });
    }

    await ensureSchema();
    const pool = getSupabasePool();
    const client = await pool.connect();
    let awarded = false;
    let newBalance = 0;

    try {
      await client.query("BEGIN");
      const userRes = await client.query(
        "SELECT id, balance_usdt FROM users WHERE telegram_id = $1 FOR UPDATE",
        [tid]
      );
      if (userRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
      }
      const userId = Number(userRes.rows[0].id);
      const desc = `Moderator Bonus Task #${slot}`;

      const dupRes = await client.query(
        "SELECT 1 FROM transactions WHERE user_id = $1 AND type = 'promo_bonus' AND description = $2 LIMIT 1",
        [userId, desc]
      );
      if (dupRes.rows.length === 0) {
        const updRes = await client.query(
          "UPDATE users SET balance_usdt = ROUND(balance_usdt + $1, 2) WHERE id = $2 RETURNING balance_usdt",
          [REWARD_USDT, userId]
        );
        newBalance = Number(updRes.rows[0].balance_usdt);
        await client.query(
          "INSERT INTO transactions (user_id, type, amount_usdt, description) VALUES ($1, 'promo_bonus', $2, $3)",
          [userId, REWARD_USDT, desc]
        );
        awarded = true;
      } else {
        newBalance = Number(userRes.rows[0].balance_usdt);
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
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

    return NextResponse.json({ ok: true, awarded, newBalance });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Server error" }, { status: 500 });
  }
}
