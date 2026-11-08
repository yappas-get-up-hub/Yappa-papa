import { describe, expect, it } from "vitest";
import { userSlug } from "@/lib/user-slug";

describe("Profile name addresses", () => {
  it("uses lowercase firstname-lastname for the current user", () => {
    expect(userSlug({ name: "Alex Rivera" })).toBe("alex-rivera");
  });
  it("normalizes accents and repeated spaces", () => {
    expect(userSlug({ name: "  José   García  " })).toBe("jose-garcia");
  });
});