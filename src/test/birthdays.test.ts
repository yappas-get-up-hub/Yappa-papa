import { describe, expect, it } from "vitest";
import { upcomingBirthdays } from "../lib/birthdays";
import type { User } from "../lib/types";

const user = (id: string, birthday?: string): User => ({ id, ...(birthday ? { birthday } : {}), name: id, handle: id, bio: "", city: "", tone: 1, following: [] });

describe("upcoming friend birthdays", () => {
  it("includes followed friends with dates and sorts nearest first", () => {
    const result = upcomingBirthdays([user("later", "12-03"), user("soon", "11-12"), user("stranger", "11-09"), user("unknown")], ["later", "soon", "unknown"], Date.UTC(2026, 10, 7));
    expect(result.map((entry) => entry.user.id)).toEqual(["soon", "later"]);
    expect(result[0]?.daysAway).toBe(5);
  });
  it("keeps today and rolls past dates into next year", () => {
    const result = upcomingBirthdays([user("past", "01-08"), user("today", "11-07")], ["past", "today"], Date.UTC(2026, 10, 7));
    expect(result[0]?.daysAway).toBe(0);
    expect(result[1]?.date).toBe(Date.UTC(2027, 0, 8));
  });
});