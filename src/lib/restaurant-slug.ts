import type { Restaurant } from "@/lib/types";

function slugifyPart(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Pretty URL segment: name + neighborhood + city (e.g. lilia-williamsburg-brooklyn-ny). */
export function restaurantSlug(
  restaurant: Pick<Restaurant, "name" | "neighborhood" | "city">,
): string {
  return [restaurant.name, restaurant.neighborhood, restaurant.city]
    .map(slugifyPart)
    .filter(Boolean)
    .join("-");
}

/**
 * Resolve a `/restaurants/:param` value: prefer the name/location slug, fall back to
 * the restaurant id so old links still open.
 */
export function findRestaurantByParam(
  restaurants: readonly Restaurant[],
  param: string,
): Restaurant | undefined {
  const decoded = decodeURIComponent(param);
  return (
    restaurants.find((r) => restaurantSlug(r) === decoded) ??
    restaurants.find((r) => r.id === decoded)
  );
}
