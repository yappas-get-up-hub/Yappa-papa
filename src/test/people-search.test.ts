import { describe, expect, it } from "vitest";

import { matchesPersonQuery } from "@/lib/people-search";

describe("people search", () => {
  const ana = { name: "Ana Díaz", handle: "anad" };
  it("matches name or username, ignoring case and a leading @", () => {
    expect(matchesPersonQuery(ana, "ana")).toBe(true);
    expect(matchesPersonQuery(ana, "@ANAD")).toBe(true);
    expect(matchesPersonQuery(ana, "  ")).toBe(true);
    expect(matchesPersonQuery(ana, "bob")).toBe(false);
  });
});
