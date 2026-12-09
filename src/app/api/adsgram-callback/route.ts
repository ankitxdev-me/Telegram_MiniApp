import { NextResponse } from "next/server";
import { supabaseDB } from "@/lib/supabaseDb";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userid = searchParams.get("userid") || searchParams.get("userId") || "";

    if (!userid) {
      return NextResponse.json({ ok: false, error: "userid is required" }, { status: 400 });
    }

    const result = await supabaseDB.rewardAdsgramTask(userid);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Adsgram callback error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
