import { NextResponse } from "next/server";
import { getSupabasePool } from "@/lib/supabaseSync";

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
    return NextResponse.json(
      { status: "error", error: err.message },
      { status: 500 }
    );
  }
}
