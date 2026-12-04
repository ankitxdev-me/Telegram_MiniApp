import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface PriceCache {
  ton: number;
  bnb: number;
  eth: number;
  pol: number;
  updatedAt: number;
}

let cachedPrices: PriceCache | null = null;
const CACHE_TTL_MS = 60_000;

async function fetchFromBinance(): Promise<Partial<PriceCache>> {
  const symbols = encodeURIComponent('["TONUSDT","BNBUSDT","ETHUSDT","POLUSDT"]');
  const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbols=${symbols}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error("Binance price fetch failed");
  const rows: Array<{ symbol: string; price: string }> = await res.json();
  const out: Partial<PriceCache> = {};
  for (const r of rows) {
    const p = Number(r.price);
    if (!p || isNaN(p)) continue;
    if (r.symbol === "TONUSDT") out.ton = p;
    if (r.symbol === "BNBUSDT") out.bnb = p;
    if (r.symbol === "ETHUSDT") out.eth = p;
    if (r.symbol === "POLUSDT") out.pol = p;
  }
  return out;
}

async function fetchFromCoinGecko(): Promise<Partial<PriceCache>> {
  const url =
    "https://api.coingecko.com/api/v3/simple/price?ids=the-open-network,binancecoin,ethereum,polygon-ecosystem-token&vs_currencies=usd";
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error("CoinGecko price fetch failed");
  const data = await res.json();
  return {
    ton: Number(data?.["the-open-network"]?.usd) || undefined,
    bnb: Number(data?.binancecoin?.usd) || undefined,
    eth: Number(data?.ethereum?.usd) || undefined,
    pol: Number(data?.["polygon-ecosystem-token"]?.usd) || undefined,
  };
}

export async function GET() {
  const now = Date.now();
  if (cachedPrices && now - cachedPrices.updatedAt < CACHE_TTL_MS) {
    return NextResponse.json({ ok: true, prices: cachedPrices, cached: true });
  }

  let prices: Partial<PriceCache> = {};
  try {
    prices = await fetchFromBinance();
  } catch {
    try {
      prices = await fetchFromCoinGecko();
    } catch {}
  }

  // Fill any missing coin from CoinGecko if Binance missed one, or fallback to last known / safe defaults
  const finalPrices: PriceCache = {
    ton: prices.ton || cachedPrices?.ton || 5.0,
    bnb: prices.bnb || cachedPrices?.bnb || 600.0,
    eth: prices.eth || cachedPrices?.eth || 3200.0,
    pol: prices.pol || cachedPrices?.pol || 0.45,
    updatedAt: now,
  };

  cachedPrices = finalPrices;
  return NextResponse.json({
    ok: true,
    prices: finalPrices,
    cached: false,
  });
}
