import { describe, expect, it } from "vitest";

import { resolveRestaurantImage } from "@/lib/restaurant-images";

describe("resolveRestaurantImage", () => {
  it("maps the Yappas HQ cover key to the bundled birthday photo", () => {
    const url = resolveRestaurantImage("yappas-hq");
    expect(url).toMatch(/yappas-hq-birthday/);
    expect(url.startsWith("yappas-hq")).toBe(false);
  });

  it("remaps legacy Lovable HQ asset paths to the bundled photo", () => {
    const legacy =
      "/__l5e/assets-v1/4c52ba87-1312-4996-b334-ef51fe5712f3/yappas-hq-birthday.webp";
    expect(resolveRestaurantImage(legacy)).toBe(resolveRestaurantImage("yappas-hq"));
  });

  it("leaves real https covers alone", () => {
    const url = "https://example.com/venue.jpg";
    expect(resolveRestaurantImage(url)).toBe(url);
  });
});
