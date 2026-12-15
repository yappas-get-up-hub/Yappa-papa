import { describe, expect, it } from "vitest";

import { timeAgo } from "@/lib/format";

const now = new Date("2026-12-15T18:00:00Z").getTime();

describe("timeAgo", () => {
  it("shows Just now for under 5 minutes", () => {
    expect(timeAgo(new Date(now - 2 * 60_000).toISOString(), now)).toBe("Just now");
    expect(timeAgo(new Date(now - 4 * 60_000).toISOString(), now)).toBe("Just now");
  });

  it("shows minutes from 5 minutes up to an hour", () => {
    expect(timeAgo(new Date(now - 5 * 60_000).toISOString(), now)).toBe("5m ago");
    expect(timeAgo(new Date(now - 45 * 60_000).toISOString(), now)).toBe("45m ago");
  });

  it("shows hours under a day", () => {
    expect(timeAgo(new Date(now - 2 * 3600_000).toISOString(), now)).toBe("2h ago");
    expect(timeAgo(new Date(now - 23 * 3600_000).toISOString(), now)).toBe("23h ago");
  });

  it("shows days under a week", () => {
    expect(timeAgo(new Date(now - 2 * 24 * 3600_000).toISOString(), now)).toBe("2d ago");
    expect(timeAgo(new Date(now - 6 * 24 * 3600_000).toISOString(), now)).toBe("6d ago");
  });

  it("shows weeks after that", () => {
    expect(timeAgo(new Date(now - 7 * 24 * 3600_000).toISOString(), now)).toBe("1w ago");
    expect(timeAgo(new Date(now - 21 * 24 * 3600_000).toISOString(), now)).toBe("3w ago");
  });
});
