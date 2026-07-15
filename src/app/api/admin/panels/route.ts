import { NextResponse } from "next/server";
import { getPanel, savePanel } from "@/lib/db";
import { jsonError, organizerAuthorized, sameOrigin, smallJson } from "@/lib/http";
import { panelInput } from "@/lib/validation";

export async function POST(request:Request) {
  if (!sameOrigin(request) || !await organizerAuthorized()) return jsonError("Sign in required", 401);
  try {
    const parsed = panelInput.safeParse(await smallJson(request, 12_000));
    if (!parsed.success) return jsonError("Check all panel fields and speaker JSON.");
    const current = await getPanel(parsed.data.id, true);
    if (!current) return jsonError("Panel not found", 404);
    await savePanel({ ...current, ...parsed.data });
    return NextResponse.json({ ok:true });
  } catch { return jsonError("Panel could not be saved", 400); }
}
