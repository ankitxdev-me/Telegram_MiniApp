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
const CACHE_TTL_MS = 180_000; // 3 minutes to avoid shared-IP rate limits

async function fetchFromBinance(baseUrl = "https://api.binance.com"): Promise<Partial<PriceCache>> {
  const symbols = encodeURIComponent('["TONUSDT","BNBUSDT","ETHUSDT","POLUSDT"]');
  const res = await fetch(`${baseUrl}/api/v3/ticker/price?symbols=${symbols}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Binance (${baseUrl}) price fetch failed: ${res.status}`);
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
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`CoinGecko price fetch failed: ${res.status}`);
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
  // Try CoinGecko first (works on US Render servers), then Binance global, then Binance.US
  try {
    prices = await fetchFromCoinGecko();
  } catch {
    try {
      prices = await fetchFromBinance("https://api.binance.com");
    } catch {
      try {
        prices = await fetchFromBinance("https://api.binance.us");
      } catch {}
    }
  }

  const gotLive = Boolean(prices.ton || prices.bnb || prices.eth || prices.pol);
  const finalPrices: PriceCache = {
    ton: prices.ton || cachedPrices?.ton || 5.0,
    bnb: prices.bnb || cachedPrices?.bnb || 600.0,
    eth: prices.eth || cachedPrices?.eth || 3200.0,
    pol: prices.pol || cachedPrices?.pol || 0.45,
    updatedAt: gotLive ? now : (cachedPrices?.updatedAt || 0),
  };

  if (gotLive) {
    cachedPrices = finalPrices;
  }
  return NextResponse.json({
    ok: true,
    prices: finalPrices,
    cached: false,
    live: gotLive,
  });
}
