import { NextResponse } from "next/server";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET() {
  try { await dbReady(); return NextResponse.json({ status:"ok", database:"ready" }); }
  catch { return NextResponse.json({ status:"degraded", database:"unavailable" }, { status:503 }); }
}
