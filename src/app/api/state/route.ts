import { NextResponse } from "next/server";
import { getPublicState } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET() {
  try { return NextResponse.json(await getPublicState(), { headers:{ "Cache-Control":"no-store" } }); }
  catch { return NextResponse.json({ error:"The live service is temporarily unavailable." }, { status:503 }); }
}
