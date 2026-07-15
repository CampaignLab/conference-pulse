import { NextResponse } from "next/server";
import { adminData } from "@/lib/db";
import { jsonError, organizerAuthorized } from "@/lib/http";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!await organizerAuthorized()) return jsonError("Sign in required", 401);
  try { return NextResponse.json(await adminData(), { headers:{ "Cache-Control":"no-store" } }); }
  catch { return jsonError("Admin data unavailable", 503); }
}
