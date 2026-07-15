import { NextResponse } from "next/server";
import { addFeedback } from "@/lib/db";
import { feedbackInput } from "@/lib/validation";
import { jsonError, sameOrigin, smallJson } from "@/lib/http";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  try {
    const input = feedbackInput.safeParse(await smallJson(request));
    if (!input.success) return jsonError("Enter feedback of up to 2,000 characters.");
    if (!await addFeedback(input.data.panelId, input.data.body)) return jsonError("Panel not found", 404);
    return NextResponse.json({ ok:true }, { status:201 });
  } catch { return jsonError("Feedback could not be sent.", 400); }
}
