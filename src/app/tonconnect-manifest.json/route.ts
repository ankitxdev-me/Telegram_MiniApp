import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawProto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "") || "https";
  const proto = rawProto.split(",")[0].trim() || "https";
  const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
  const host = rawHost.split(",")[0].trim();
  const origin = `${proto}://${host}`;

  return NextResponse.json(
    {
      url: origin,
      name: "Christmas Wallet",
      iconUrl: `${origin}/assets/usdt_coin.png`,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
