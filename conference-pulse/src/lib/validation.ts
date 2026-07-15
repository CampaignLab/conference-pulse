import { z } from "zod";
import { CONSENT_VERSION, INTERESTS } from "./types";

const panelId = z.string().regex(/^(panel-[1-9]|fireside)$/);
const deviceId = z.string().uuid();

export const commentInput = z.object({
  panelId,
  deviceId,
  body: z.string().trim().min(1).max(140),
});

export const voteInput = z.object({
  panelId,
  deviceId,
  choice: z.enum(["hype", "work", "real"]),
});

export const feedbackInput = z.object({
  panelId,
  body: z.string().trim().min(1).max(2000),
});

export const signupInput = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  orgRole: z.string().trim().max(300).optional().default(""),
  consent: z.literal(true),
  consentVersion: z.literal(CONSENT_VERSION),
});

export const panelInput = z.object({
  id: panelId,
  tag: z.string().trim().min(1).max(40),
  timeLabel: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(300),
  chair: z.string().trim().min(1).max(200),
  commentPrompt: z.string().trim().min(1).max(300),
  framingQuestion: z.string().trim().min(1).max(600),
  speakers: z.array(z.object({ name: z.string().trim().min(1).max(120), org: z.string().trim().max(120) })).max(12),
  published: z.boolean(),
});

export function parseSummary(raw: string): string[] {
  const clean = raw.replace(/```(?:json)?/gi, "").trim();
  const value: unknown = JSON.parse(clean);
  if (!Array.isArray(value) || value.length < 2 || value.length > 4) throw new Error("Expected 2–4 takes");
  const items = value.map((item) => {
    if (typeof item !== "string" || item.trim().split(/\s+/).length >= 15 || !item.trim()) throw new Error("Invalid take");
    return item.trim();
  });
  return items;
}

export function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
