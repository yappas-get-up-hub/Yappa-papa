import { describe, expect, it } from "vitest";

import { isSearchBoxRestaurant } from "@/lib/backfill-restaurant-covers";
import { mapboxStaticCoverUrl } from "@/lib/restaurant-search";

describe("cover backfill helpers", () => {
  it("keeps the deprecated static helper for detection only", () => {
    const url = mapboxStaticCoverUrl(38.9, -77.04, "pk.test");
    expect(url).toContain("api.mapbox.com/styles/v1/mapbox/streets-v12/static/");
    expect(url).toContain("access_token=pk.test");
  });

  it("detects Search Box restaurants for description backfill", () => {
    expect(isSearchBoxRestaurant("mb_abc", {})).toBe(true);
    expect(isSearchBoxRestaurant("x", { source: "mapbox", mapboxId: "abc" })).toBe(true);
    expect(isSearchBoxRestaurant("yappashq", { source: "manual" })).toBe(false);
  });
});
