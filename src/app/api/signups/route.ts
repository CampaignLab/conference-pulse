import { NextResponse } from "next/server";
import { signup, signupCount } from "@/lib/db";
import { jsonError, sameOrigin, smallJson } from "@/lib/http";
import { signupInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
export async function GET() {
  try { return NextResponse.json({ count:await signupCount() }, { headers:{ "Cache-Control":"no-store" } }); }
  catch { return jsonError("Count unavailable", 503); }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("Invalid origin", 403);
  try {
    const input = signupInput.safeParse(await smallJson(request));
    if (!input.success) return jsonError("Check your email and confirm consent.");
    const result = await signup({ email:input.data.email, interests:input.data.interests, orgRole:input.data.orgRole, consentVersion:input.data.consentVersion });
    if (result === "duplicate") return jsonError("That email has already joined.", 409);
    return NextResponse.json({ ok:true }, { status:201 });
  } catch { return jsonError("Signup could not be saved.", 400); }
}
