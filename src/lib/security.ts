import { createHash, createHmac, timingSafeEqual } from "crypto";

const COOKIE = "conference_pulse_organizer";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

export function hashDevice(deviceId: string): string {
  return createHmac("sha256", required("DEVICE_HASH_SECRET")).update(deviceId).digest("hex");
}

export function verifyPassphrase(passphrase: string): boolean {
  const expected = createHash("sha256").update(required("ORGANIZER_PASSPHRASE")).digest();
  const actual = createHash("sha256").update(passphrase).digest();
  return timingSafeEqual(actual, expected);
}

export function createSession(): string {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 60 * 60 * 1000 })).toString("base64url");
  const signature = createHmac("sha256", required("SESSION_SECRET")).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function validSession(token?: string): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = createHmac("sha256", required("SESSION_SECRET")).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now(); } catch { return false; }
}

export { COOKIE };
