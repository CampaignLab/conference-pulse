import { afterEach, describe, expect, it } from "vitest";
import { createSession, hashDevice, makePasswordHash, validSession, verifyPassphrase } from "./security";

const old = { ...process.env };
afterEach(()=>{ process.env={...old}; });
describe("security helpers",()=>{
  it("hashes device IDs without retaining the source",()=>{process.env.DEVICE_HASH_SECRET="device-secret";expect(hashDevice("device-a")).toHaveLength(64);expect(hashDevice("device-a")).not.toContain("device-a")});
  it("verifies scrypt passphrases",()=>{process.env.ORGANIZER_PASSWORD_HASH=makePasswordHash("a long test passphrase");expect(verifyPassphrase("a long test passphrase")).toBe(true);expect(verifyPassphrase("wrong")).toBe(false)});
  it("signs and rejects modified sessions",()=>{process.env.SESSION_SECRET="a-session-secret-that-is-long-enough";const token=createSession();expect(validSession(token)).toBe(true);expect(validSession(token+"x")).toBe(false)});
});
