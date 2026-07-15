import { NextResponse } from "next/server";
import { purgePrivateData } from "@/lib/db";
import { jsonError, organizerAuthorized, sameOrigin, smallJson } from "@/lib/http";

export async function DELETE(request:Request) {
  if (!sameOrigin(request) || !await organizerAuthorized()) return jsonError("Sign in required", 401);
  try {
    const body = await smallJson(request, 1024) as { confirmation?:unknown };
    if (body.confirmation !== "DELETE SIGNUPS AND FEEDBACK") return jsonError("Confirmation text did not match");
    return NextResponse.json({ ok:true, deleted:await purgePrivateData() });
  } catch { return jsonError("Private data could not be deleted", 400); }
}
