import { describe, expect, it } from "vitest";
import { csvCell, parseSummary, signupInput, voteInput } from "./validation";
import { CONSENT_VERSION } from "./types";

describe("public validation", () => {
  it("accepts only known vote choices and UUID devices", () => {
    expect(voteInput.safeParse({ panelId:"panel-1", deviceId:"3b241101-e2bb-4255-8caf-4136c566a962", choice:"real" }).success).toBe(true);
    expect(voteInput.safeParse({ panelId:"panel-1", deviceId:"x", choice:"yes" }).success).toBe(false);
  });
  it("requires the recorded consent version", () => {
    expect(signupInput.safeParse({ email:"Person@Example.com", interests:[], consent:true, consentVersion:CONSENT_VERSION }).success).toBe(true);
    expect(signupInput.safeParse({ email:"p@example.com", interests:[], consent:false, consentVersion:CONSENT_VERSION }).success).toBe(false);
  });
});

describe("summary parsing", () => {
  it("accepts 2–4 short strings and strips fences", () => expect(parseSummary('```json\n["Trust remains decisive", "Speed needs accountability"]\n```')).toHaveLength(2));
  it("rejects prose and long takes", () => expect(() => parseSummary('["one", "this sentence contains far too many words for a live take because it keeps going past fourteen"]')).toThrow());
});

describe("CSV safety", () => {
  it("neutralises spreadsheet formulas and quotes fields", () => {
    expect(csvCell("=IMPORTXML('bad')")).toBe('"\'=IMPORTXML(\'bad\')"');
    expect(csvCell('a"b')).toBe('"a""b"');
  });
});
