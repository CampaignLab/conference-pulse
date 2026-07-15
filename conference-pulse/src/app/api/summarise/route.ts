import { NextResponse } from "next/server";
import { getPublicState, saveSummary, withSummaryLock } from "@/lib/db";
import { jsonError, sameOrigin } from "@/lib/http";
import { parseSummary } from "@/lib/validation";

export async function POST(request:Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ skipped:"AI summarisation is not configured" });
  try {
    const state = await getPublicState();
    if (!state.activePanelId) return NextResponse.json({ skipped:"No live panel" });
    const work = await withSummaryLock(state.activePanelId);
    if (!work) return NextResponse.json({ skipped:"No summary due" });
    const prompt = `You are summarising live audience comments from a UK political campaigning conference panel.\n\nPanel: ${work.panel.title}\nComment prompt shown to the audience: "${work.panel.commentPrompt}"\nFraming question for the panel discussion: "${work.panel.framingQuestion}"\n\nRaw audience comments (newest last), one per line:\n${work.comments.join("\n")}\n\nReturn ONLY a JSON array of 2-4 short strings (each under 15 words), each capturing a distinct recurring take, tension, or notable outlier in the comments. No preamble, no markdown fences, just the JSON array.`;
    const response = await fetch("https://api.anthropic.com/v1/messages", { method:"POST", headers:{ "content-type":"application/json", "x-api-key":apiKey, "anthropic-version":"2023-06-01" }, body:JSON.stringify({ model:process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6", max_tokens:1000, messages:[{ role:"user", content:prompt }] }), signal:AbortSignal.timeout(20_000) });
    if (!response.ok) return jsonError("Summary provider unavailable", 502);
    const data = await response.json() as { content?:Array<{type:string;text?:string}> };
    const items = parseSummary(data.content?.filter(x=>x.type === "text").map(x=>x.text || "").join("") || "");
    await saveSummary(work.panel.id, items, work.count);
    return NextResponse.json({ ok:true, items });
  } catch { return jsonError("Previous summary retained", 502); }
}
