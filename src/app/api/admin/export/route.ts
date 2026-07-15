import { NextResponse } from "next/server";
import { adminData, audit } from "@/lib/db";
import { csvCell } from "@/lib/validation";
import { jsonError, organizerAuthorized } from "@/lib/http";

export async function GET(request:Request) {
  if (!await organizerAuthorized()) return jsonError("Sign in required", 401);
  const format = new URL(request.url).searchParams.get("format") === "json" ? "json" : "csv";
  const data = await adminData();
  await audit("export_private_data", { format, signupCount:data.signups.length, feedbackCount:data.feedback.length });
  if (format === "json") {
    return new NextResponse(JSON.stringify({ exportedAt:new Date().toISOString(), signups:data.signups, feedback:data.feedback }, null, 2), { headers:{ "Content-Type":"application/json", "Content-Disposition":'attachment; filename="conference-pulse-export.json"', "Cache-Control":"no-store" } });
  }
  const lines = [
    ["record_type","email","interests","org_role","panel_id","body","consent_version","created_at"],
    ...data.signups.map((r) => ["signup",r.email,(r.interests as string[]).join("; "),r.org_role,"","",r.consent_text_version,r.created_at]),
    ...data.feedback.map((r) => ["feedback","","","",r.panel_id,r.body,"",r.created_at]),
  ].map((row) => row.map(csvCell).join(","));
  return new NextResponse(lines.join("\r\n"), { headers:{ "Content-Type":"text/csv; charset=utf-8", "Content-Disposition":'attachment; filename="conference-pulse-export.csv"', "Cache-Control":"no-store" } });
}
