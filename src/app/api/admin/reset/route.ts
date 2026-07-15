import { NextResponse } from "next/server";
import { resetEventData } from "@/lib/db";
import { jsonError, organizerAuthorized, sameOrigin, smallJson } from "@/lib/http";

export async function DELETE(request: Request) {
  if (!sameOrigin(request) || !await organizerAuthorized()) return jsonError("Sign in required", 401);
  try {
    const body = await smallJson(request, 1024) as { confirmation?: unknown };
    if (body.confirmation !== "CLEAR ALL EVENT DATA") return jsonError("Confirmation text did not match");
    return NextResponse.json({ ok: true, deleted: await resetEventData() });
  } catch { return jsonError("Event data could not be cleared", 400); }
}
