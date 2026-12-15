import { describe, expect, it } from "vitest";

import { toIso } from "@/lib/firestore-mappers";

describe("firestore mappers", () => {
  it("normalizes ISO strings and dates", () => {
    expect(toIso("2026-11-07T02:00:00.000Z")).toBe("2026-11-07T02:00:00.000Z");
    expect(toIso(new Date("2026-11-07T02:00:00.000Z"))).toBe("2026-11-07T02:00:00.000Z");
  });

  it("falls back for empty values", () => {
    expect(toIso(undefined)).toBe(new Date(0).toISOString());
  });
});
