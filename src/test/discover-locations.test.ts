import { describe, expect, it } from "vitest";

import { radiusCornerDeltas } from "@/lib/geo-radius";
import { restaurants } from "@/lib/mock-data";
import { YAPPAS_HQ_RESTAURANT_ID, yappasHqRestaurantFields } from "@/lib/yappas-hq";

describe("discovery locations", () => {
  it("starts with no seeded restaurants — places come from Firestore", () => {
    expect(restaurants).toEqual([]);
  });

  it("defines Yappas Headquarters in Merrifield, VA", () => {
    const hq = yappasHqRestaurantFields("uid-alex");
    expect(YAPPAS_HQ_RESTAURANT_ID).toBe("yappashq");
    expect(hq.name).toBe("Yappas Headquarters");
    expect(hq.city).toBe("Merrifield");
    expect(hq.state).toBe("VA");
    expect(hq.location.latitude).toBeGreaterThan(38.85);
    expect(hq.location.latitude).toBeLessThan(38.9);
    expect(hq.location.longitude).toBeGreaterThan(-77.25);
    expect(hq.location.longitude).toBeLessThan(-77.2);
  });

  it("sizes Discover’s opening viewport to about two miles", () => {
    const { latDelta, lngDelta } = radiusCornerDeltas(38.87, 2);
    // ~2 / 69.172 ≈ 0.0289° latitude in each direction
    expect(latDelta).toBeGreaterThan(0.028);
    expect(latDelta).toBeLessThan(0.03);
    // Longitude stretch is a bit wider at mid-latitudes
    expect(lngDelta).toBeGreaterThan(latDelta);
    expect(lngDelta).toBeLessThan(0.04);
  });
});
