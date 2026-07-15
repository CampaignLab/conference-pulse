import { NextResponse } from "next/server";
import { addVote } from "@/lib/db";
import { jsonError, sameOrigin, smallJson } from "@/lib/http";
import { hashDevice } from "@/lib/security";
import { voteInput } from "@/lib/validation";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  try {
    const input = voteInput.safeParse(await smallJson(request));
    if (!input.success) return jsonError("Invalid vote.");
    const result = await addVote(input.data.panelId, hashDevice(input.data.deviceId), input.data.choice);
    if (result === "duplicate") return jsonError("You've already voted on this panel.", 409);
    if (result === "closed") return jsonError("Voting is not open for this panel.", 409);
    return NextResponse.json({ ok:true }, { status:201 });
  } catch { return jsonError("Vote could not be logged.", 400); }
}
