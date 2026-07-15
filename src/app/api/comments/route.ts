import { NextResponse } from "next/server";
import { addComment } from "@/lib/db";
import { jsonError, sameOrigin, smallJson } from "@/lib/http";
import { hashDevice } from "@/lib/security";
import { commentInput } from "@/lib/validation";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  try {
    const input = commentInput.safeParse(await smallJson(request));
    if (!input.success) return jsonError("Enter a comment of up to 140 characters.");
    const result = await addComment(input.data.panelId, hashDevice(input.data.deviceId), input.data.body);
    if (result.status === "limited") return jsonError("Please wait ten seconds before commenting again.", 429);
    if (result.status === "not_found") return jsonError("Panel not found", 404);
    return NextResponse.json({ ok:true }, { status:201 });
  } catch (error) { return jsonError(error instanceof Error && error.message === "BODY_TOO_LARGE" ? "Request too large" : "Comment could not be added.", 400); }
}
