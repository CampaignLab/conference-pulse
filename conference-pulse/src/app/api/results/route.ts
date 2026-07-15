import { NextResponse } from "next/server";
import { allDayResults } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET() {
  try { return NextResponse.json({ results:await allDayResults() }, { headers:{ "Cache-Control":"no-store" } }); }
  catch { return NextResponse.json({ error:"Results unavailable" }, { status:503 }); }
}
