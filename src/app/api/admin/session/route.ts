import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, createSession, validSession, verifyPassphrase } from "@/lib/security";
import { jsonError, sameOrigin, smallJson } from "@/lib/http";

export async function GET() {
  const store = await cookies();
  return NextResponse.json({ authenticated:validSession(store.get(COOKIE)?.value) });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  try {
    const body = await smallJson(request, 1024) as { passphrase?:unknown };
    if (typeof body.passphrase !== "string" || !verifyPassphrase(body.passphrase)) return jsonError("Incorrect passphrase", 401);
    const response = NextResponse.json({ ok:true });
    response.cookies.set(COOKIE, createSession(), { httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"strict", path:"/", maxAge:12*60*60 });
    return response;
  } catch { return jsonError("Login unavailable", 400); }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  const response = NextResponse.json({ ok:true });
  response.cookies.set(COOKIE, "", { httpOnly:true, expires:new Date(0), path:"/" });
  return response;
}
