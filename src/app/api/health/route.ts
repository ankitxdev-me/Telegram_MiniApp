import { NextResponse } from "next/server";
import dns from "node:dns";
import { getSupabasePool } from "@/lib/supabaseSync";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { status: "error", error: "FATAL: DATABASE_URL is missing. Application connects strictly to Supabase." },
        { status: 500 }
      );
    }

    const pool = getSupabasePool();
    const result = await pool.query("SELECT COUNT(*) as count FROM countries;");
    const count = Number(result.rows[0]?.count || 0);

    return NextResponse.json(
      {
        status: "ok",
        database: "supabase",
        countriesCount: count,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err: any) {
    const isEnetUnreach = err?.message && err.message.includes("ENETUNREACH");
    return NextResponse.json(
      {
        status: "error",
        error: err.message,
        hint: isEnetUnreach
          ? "Render is IPv4-only. Your DATABASE_URL resolved to an IPv6 address. Please switch to the Supabase Connection Pooler URL (aws-0-*.pooler.supabase.com:6543) in your Render environment variables."
          : undefined,
      },
      { status: 500 }
    );
  }
}
