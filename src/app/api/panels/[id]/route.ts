import { NextResponse } from "next/server";
import { getPulse } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params:Promise<{id:string}> }) {
  try {
    const pulse = await getPulse((await params).id);
    return pulse ? NextResponse.json(pulse, { headers:{ "Cache-Control":"no-store" } }) : NextResponse.json({ error:"Panel not found" }, { status:404 });
  } catch { return NextResponse.json({ error:"The live service is temporarily unavailable." }, { status:503 }); }
}
