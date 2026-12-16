import { describe, expect, it } from "vitest";

import {
  ALEX_RIVERA_EMAIL,
  isAlexRiveraAccount,
  isAlexRiveraProfile,
  isYappasHqCheckInId,
} from "@/lib/alex-rivera";

describe("isAlexRiveraAccount", () => {
  it("matches the demo-host email case-insensitively", () => {
    expect(isAlexRiveraAccount(ALEX_RIVERA_EMAIL)).toBe(true);
    expect(isAlexRiveraAccount("TaxThePoor8@gmail.com")).toBe(true);
  });

  it("rejects other accounts", () => {
    expect(isAlexRiveraAccount("ratoavina24@gmail.com")).toBe(false);
    expect(isAlexRiveraAccount(null)).toBe(false);
    expect(isAlexRiveraAccount("")).toBe(false);
  });
});

describe("isAlexRiveraProfile", () => {
  it("matches Alex by name and handle", () => {
    expect(isAlexRiveraProfile({ name: "Alex Rivera", handle: "alexeats" })).toBe(true);
  });

  it("rejects other profiles", () => {
    expect(isAlexRiveraProfile({ name: "Rato", handle: "ratoavina24" })).toBe(false);
  });
});

describe("isYappasHqCheckInId", () => {
  it("detects HQ check-in ids", () => {
    expect(isYappasHqCheckInId("yappashq_abc")).toBe(true);
    expect(isYappasHqCheckInId("abc")).toBe(false);
  });
});
