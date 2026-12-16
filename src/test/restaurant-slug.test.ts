import { describe, expect, it } from "vitest";

import { findRestaurantByParam, restaurantSlug } from "@/lib/restaurant-slug";
import type { Restaurant } from "@/lib/types";

const lilia = {
  id: "abc123",
  name: "Lilia",
  neighborhood: "Williamsburg",
  city: "Brooklyn, NY",
} as Pick<Restaurant, "id" | "name" | "neighborhood" | "city">;

describe("restaurantSlug", () => {
  it("builds a name/location slug", () => {
    expect(restaurantSlug(lilia)).toBe("lilia-williamsburg-brooklyn-ny");
  });

  it("strips accents and punctuation", () => {
    expect(
      restaurantSlug({
        name: "Café León",
        neighborhood: "East Village",
        city: "New York",
      }),
    ).toBe("cafe-leon-east-village-new-york");
  });
});

describe("findRestaurantByParam", () => {
  const list = [lilia as Restaurant];

  it("finds by slug or legacy id", () => {
    expect(findRestaurantByParam(list, "lilia-williamsburg-brooklyn-ny")?.id).toBe("abc123");
    expect(findRestaurantByParam(list, "abc123")?.id).toBe("abc123");
    expect(findRestaurantByParam(list, "missing")).toBeUndefined();
  });
});
