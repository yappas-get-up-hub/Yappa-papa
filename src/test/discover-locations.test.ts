import { describe, expect, it } from "vitest";
import { restaurants } from "@/lib/mock-data";

describe("discovery locations", () => {
  it("places the DC restaurants inside Washington, DC", () => {
    const dc = restaurants.filter((r) => r.id !== "yappashq");
    expect(dc).toHaveLength(11);
    for (const restaurant of dc) {
      expect(restaurant.city).toBe("Washington, DC");
      expect(restaurant.lat).toBeGreaterThan(38.87);
      expect(restaurant.lat).toBeLessThan(38.94);
      expect(restaurant.lng).toBeGreaterThan(-77.08);
      expect(restaurant.lng).toBeLessThan(-76.97);
    }
  });

  it("places Yappas Headquarters in Merrifield, VA", () => {
    const hq = restaurants.find((r) => r.id === "yappashq");
    expect(hq).toBeDefined();
    expect(hq!.name).toBe("Yappas Headquarters");
    expect(hq!.city).toBe("Merrifield, VA");
    expect(hq!.lat).toBeGreaterThan(38.85);
    expect(hq!.lat).toBeLessThan(38.9);
    expect(hq!.lng).toBeGreaterThan(-77.25);
    expect(hq!.lng).toBeLessThan(-77.2);
  });
});
