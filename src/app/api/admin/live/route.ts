import { NextResponse } from "next/server";
import { setLive } from "@/lib/db";
import { jsonError, organizerAuthorized, sameOrigin, smallJson } from "@/lib/http";
import { z } from "zod";

const input = z.object({ panelId:z.string().regex(/^(panel-[1-9]|fireside)$/).nullable(), ballotOpen:z.boolean() });
export async function POST(request:Request) {
  if (!sameOrigin(request) || !await organizerAuthorized()) return jsonError("Sign in required", 401);
  try {
    const parsed = input.safeParse(await smallJson(request));
    if (!parsed.success || (!parsed.data.panelId && parsed.data.ballotOpen)) return jsonError("Invalid live state");
    await setLive(parsed.data.panelId, parsed.data.ballotOpen);
    return NextResponse.json({ ok:true });
  } catch { return jsonError("Live state could not be changed", 400); }
}
