import { NextResponse } from "next/server";
import { deleteComment } from "@/lib/db";
import { jsonError, organizerAuthorized, sameOrigin, smallJson } from "@/lib/http";
import { z } from "zod";

export async function DELETE(request:Request) {
  if (!sameOrigin(request) || !await organizerAuthorized()) return jsonError("Sign in required", 401);
  try {
    const parsed = z.object({ id:z.number().int().positive() }).safeParse(await smallJson(request));
    if (!parsed.success) return jsonError("Invalid comment");
    if (!await deleteComment(parsed.data.id)) return jsonError("Comment not found", 404);
    return NextResponse.json({ ok:true });
  } catch { return jsonError("Comment could not be removed", 400); }
}
