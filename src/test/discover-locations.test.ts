import { describe, expect, it } from "vitest";
import { restaurants } from "@/lib/mock-data";

describe("Washington, DC discovery locations", () => {
  it("places all sample restaurants inside Washington, DC", () => {
    expect(restaurants).toHaveLength(11);
    for (const restaurant of restaurants) {
      expect(restaurant.city).toBe("Washington, DC");
      expect(restaurant.lat).toBeGreaterThan(38.87);
      expect(restaurant.lat).toBeLessThan(38.94);
      expect(restaurant.lng).toBeGreaterThan(-77.08);
      expect(restaurant.lng).toBeLessThan(-76.97);
    }
  });
});