import { describe, expect, it } from "vitest";

import { formatCity } from "@/lib/city-search";

describe("city suggestions", () => {
  it("formats US cities as City, ST", () => {
    expect(
      formatCity({
        properties: {
          mapbox_id: "b1",
          name: "Brooklyn",
          place_formatted: "New York, United States",
          context: {
            region: { name: "New York", region_code: "NY" },
            country: { name: "United States", country_code: "us" },
          },
        },
      }),
    ).toEqual({ id: "b1", label: "Brooklyn, NY", detail: "New York, United States" });
  });

  it("formats other cities as City, Country", () => {
    expect(
      formatCity({
        properties: {
          mapbox_id: "p1",
          name: "Paris",
          place_formatted: "Île-de-France, France",
          context: {
            region: { name: "Île-de-France", region_code: "IDF" },
            country: { name: "France", country_code: "fr" },
          },
        },
      })?.label,
    ).toBe("Paris, France");
  });

  it("skips results without a name", () => {
    expect(formatCity({ properties: {} })).toBeNull();
  });
});
