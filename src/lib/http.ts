import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, validSession } from "./security";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function organizerAuthorized() {
  const store = await cookies();
  return validSession(store.get(COOKIE)?.value);
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}

export async function smallJson(request: Request, max = 4096): Promise<unknown> {
  const size = Number(request.headers.get("content-length") || 0);
  if (size > max) throw new Error("BODY_TOO_LARGE");
  const text = await request.text();
  if (text.length > max) throw new Error("BODY_TOO_LARGE");
  return JSON.parse(text);
}
