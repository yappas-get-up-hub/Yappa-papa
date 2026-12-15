import { describe, expect, it } from "vitest";

import {
  coverPhotoFromRetrieve,
  descriptionFromRetrieve,
  formatSuggestion,
  isMapboxStaticCover,
  mapboxRestaurantDocId,
  mapboxStaticCoverUrl,
  parseRetrieveFeature,
  priceLevelFromRetrieve,
} from "@/lib/restaurant-search";
import { mapboxRestaurantFields, manualRestaurantFields } from "@/lib/ensure-restaurant";

describe("mapboxRestaurantDocId", () => {
  it("prefixes and sanitizes slashes", () => {
    expect(mapboxRestaurantDocId("abc/def")).toBe("mb_abc_def");
  });
});

describe("nearby category parsing", () => {
  it("maps category search features like retrieve", () => {
    const place = parseRetrieveFeature({
      geometry: { coordinates: [-77.04, 38.9] },
      properties: {
        mapbox_id: "poi.nearby",
        name: "Inca Social",
        place_formatted: "Washington, District of Columbia",
        poi_category: ["Peruvian restaurant"],
        coordinates: { longitude: -77.04, latitude: 38.9 },
        context: {
          place: { name: "Washington" },
          region: { name: "District of Columbia", region_code: "DC" },
          country: { name: "United States", country_code: "us" },
        },
      },
    });
    expect(place).toMatchObject({
      mapboxId: "poi.nearby",
      name: "Inca Social",
      city: "Washington",
      state: "DC",
      lat: 38.9,
      lng: -77.04,
    });
  });
});

describe("formatSuggestion", () => {
  it("maps Search Box suggest hits", () => {
    expect(
      formatSuggestion({
        mapbox_id: "poi.1",
        name: "Salvia",
        full_address: "123 Main St, Brooklyn, NY",
        feature_type: "poi",
        poi_category: ["Italian restaurant"],
      }),
    ).toEqual({
      mapboxId: "poi.1",
      name: "Salvia",
      detail: "123 Main St, Brooklyn, NY",
      featureType: "poi",
      categories: ["Italian restaurant"],
    });
  });

  it("skips incomplete hits", () => {
    expect(formatSuggestion({ name: "No id" })).toBeNull();
  });
});

describe("parseRetrieveFeature", () => {
  it("reads coordinates, context, and Mapbox photo", () => {
    expect(
      parseRetrieveFeature({
        geometry: { coordinates: [-73.9, 40.7] },
        properties: {
          mapbox_id: "poi.1",
          name: "Salvia",
          full_address: "123 Main, Brooklyn, NY",
          place_formatted: "Brooklyn, New York, United States",
          poi_category: ["Italian restaurant", "Wine bar"],
          metadata: {
            primary_photo: "https://ir.4sqi.net/img/general/original/photo.jpg",
            detailed_description: "Hand-rolled pasta in a candlelit room.",
            price_level: "$$$",
          },
          context: {
            place: { name: "Brooklyn" },
            region: { name: "New York", region_code: "NY" },
            country: { name: "United States", country_code: "us" },
          },
        },
      }),
    ).toMatchObject({
      mapboxId: "poi.1",
      name: "Salvia",
      city: "Brooklyn",
      state: "NY",
      lat: 40.7,
      lng: -73.9,
      cuisine: ["Italian restaurant", "Wine bar"],
      coverPhoto: "https://ir.4sqi.net/img/general/original/photo.jpg",
      description: "Hand-rolled pasta in a candlelit room.",
      priceLevel: 3,
    });
  });
});

describe("venue metadata", () => {
  it("uses Mapbox detailed_description for About when present", () => {
    expect(
      descriptionFromRetrieve({
        metadata: { detailed_description: "  A neighborhood bistro.  " },
      }),
    ).toBe("A neighborhood bistro.");
    expect(priceLevelFromRetrieve({ metadata: { price_level: "$$" } })).toBe(2);
    expect(priceLevelFromRetrieve({ metadata: {} })).toBe(1);
  });

  it("leaves About empty when Mapbox has no detailed_description", () => {
    expect(
      descriptionFromRetrieve({
        poi_category: ["restaurant"],
        metadata: { rating: 3.87, takeout: true },
      }),
    ).toBe("");
  });
});

describe("cover photos", () => {
  it("uses primary_photo then photos[] from metadata only", () => {
    expect(
      coverPhotoFromRetrieve(
        { metadata: { primary_photo: "https://cdn.example/a.jpg" } },
        40.7,
        -73.9,
        "pk.test",
      ),
    ).toBe("https://cdn.example/a.jpg");
    expect(
      coverPhotoFromRetrieve(
        { metadata: { photos: [{ url: "https://cdn.example/b.jpg" }] } },
        40.7,
        -73.9,
        "pk.test",
      ),
    ).toBe("https://cdn.example/b.jpg");
    expect(
      coverPhotoFromRetrieve(
        { metadata: { photos: ["https://cdn.example/c.jpg"] } },
        40.7,
        -73.9,
        "pk.test",
      ),
    ).toBe("https://cdn.example/c.jpg");
    // No Mapbox venue photo → empty (never a static map image).
    expect(coverPhotoFromRetrieve({}, 40.7, -73.9, "pk.test")).toBe("");
  });

  it("detects Mapbox static map URLs", () => {
    const url = mapboxStaticCoverUrl(40.7, -73.9, "pk.test");
    expect(isMapboxStaticCover(url)).toBe(true);
    expect(isMapboxStaticCover("https://ir.4sqi.net/img/general/original/x.jpg")).toBe(false);
  });
});

describe("restaurant write fields", () => {
  it("builds mapbox create payload keys", () => {
    const fields = mapboxRestaurantFields(
      {
        mapboxId: "poi.1",
        name: "Salvia",
        address: "123 Main",
        placeFormatted: "Brooklyn, NY",
        city: "Brooklyn",
        state: "NY",
        cuisine: ["Italian"],
        lat: 40.7,
        lng: -73.9,
        coverPhoto: "https://cdn.example/salvia.jpg",
        description: "Hand-rolled pasta.",
        priceLevel: 3,
      },
      "uid-1",
    );
    expect(fields.source).toBe("mapbox");
    expect(fields.createdBy).toBe("uid-1");
    expect(fields.mapboxId).toBe("poi.1");
    expect(fields.coverPhoto).toBe("https://cdn.example/salvia.jpg");
    expect(fields.description).toBe("Hand-rolled pasta.");
    expect(fields.priceLevel).toBe(3);
    expect(fields.location.latitude).toBe(40.7);
  });

  it("builds manual create payload without mapboxId", () => {
    const fields = manualRestaurantFields({ name: "Corner Deli", city: "Queens", state: "NY" }, "uid-1");
    expect(fields.source).toBe("manual");
    expect(fields).not.toHaveProperty("mapboxId");
    expect(fields.name).toBe("Corner Deli");
  });
});
