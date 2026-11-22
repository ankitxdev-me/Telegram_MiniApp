import { NextResponse } from "next/server";
import { sqliteDB } from "@/lib/sqlite";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Quick test of database connection
    const countries = sqliteDB.getCountries();
    return NextResponse.json(
      {
        status: "ok",
        uptime: process.uptime(),
        countriesCount: countries.length,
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
