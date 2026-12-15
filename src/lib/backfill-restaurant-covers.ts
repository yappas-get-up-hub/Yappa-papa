import { collection, doc, getDocs, updateDoc } from "firebase/firestore";

import { db } from "@/lib/firebase";
import { getMapboxToken } from "@/lib/mapbox-token";
import {
  isMapboxStaticCover,
  retrieveRestaurantDetails,
} from "@/lib/restaurant-search";
import {
  RESTAURANTS_COLLECTION,
  restaurantFromFirestore,
} from "@/lib/top-restaurants";
import type { Restaurant } from "@/lib/types";

const CONCURRENCY = 3;

function needsCover(data: Record<string, unknown>): boolean {
  const cover = data["coverPhoto"];
  if (typeof cover !== "string" || cover.trim() === "") return true;
  // Static map placeholders should be replaced with venue photos or cleared.
  return isMapboxStaticCover(cover);
}

function needsDescription(data: Record<string, unknown>): boolean {
  const description = data["description"];
  return typeof description !== "string" || description.trim() === "";
}

/** True for places created from Mapbox Search Box. */
export function isSearchBoxRestaurant(id: string, data: Record<string, unknown>): boolean {
  if (data["source"] === "mapbox") return true;
  if (typeof data["mapboxId"] === "string" && data["mapboxId"].trim()) return true;
  return id.startsWith("mb_");
}

function mapboxIdFromDoc(id: string, data: Record<string, unknown>): string | null {
  const stored = data["mapboxId"];
  if (typeof stored === "string" && stored.trim()) return stored.trim();
  if (id.startsWith("mb_") && id.length > 3) return id.slice(3);
  return null;
}

/** Resolve cover + description patches for an existing Search Box restaurant. */
export async function resolveMissingMapboxMetadata(
  id: string,
  data: Record<string, unknown>,
): Promise<{ coverPhoto?: string; description?: string }> {
  const wantCover = needsCover(data);
  const wantDescription = needsDescription(data);
  if (!wantCover && !wantDescription) return {};

  if (!getMapboxToken()) return {};

  const patch: { coverPhoto?: string; description?: string } = {};
  const mapboxId = mapboxIdFromDoc(id, data);
  const currentCover = typeof data["coverPhoto"] === "string" ? data["coverPhoto"] : "";

  if (mapboxId && (wantCover || wantDescription)) {
    try {
      const place = await retrieveRestaurantDetails(mapboxId);
      if (wantCover) {
        const next = (place?.coverPhoto ?? "").trim().slice(0, 2048);
        const nextIsVenue = Boolean(next) && !isMapboxStaticCover(next);
        // Only store real metadata photos. Clear leftover static-map placeholders.
        if (nextIsVenue) {
          if (next !== currentCover) patch.coverPhoto = next;
        } else if (isMapboxStaticCover(currentCover)) {
          patch.coverPhoto = "";
        }
      }
      if (wantDescription && place?.description) {
        patch.description = place.description.slice(0, 500);
      }
    } catch (error) {
      console.error("Couldn't fetch Mapbox metadata for", id, error);
    }
  }

  return patch;
}

/** @deprecated Prefer resolveMissingMapboxMetadata — kept for existing tests. */
export async function resolveMissingCoverPhoto(
  id: string,
  data: Record<string, unknown>,
): Promise<string | null> {
  const patch = await resolveMissingMapboxMetadata(id, data);
  return patch.coverPhoto ?? null;
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

/**
 * Fills empty coverPhoto / description on Mapbox Search Box restaurants
 * and returns the full updated catalog.
 */
export async function backfillRestaurantCovers(
  onProgress?: (restaurant: Restaurant) => void,
): Promise<Restaurant[]> {
  if (!db) return [];
  const snapshot = await getDocs(collection(db, RESTAURANTS_COLLECTION));
  const docs = snapshot.docs.filter((d) => d.data()["isActive"] !== false);
  let patched = 0;

  const updated = await mapPool(docs, CONCURRENCY, async (snap) => {
    const data = snap.data() as Record<string, unknown>;
    const searchBox = isSearchBoxRestaurant(snap.id, data);
    const shouldPatch =
      (searchBox && (needsCover(data) || needsDescription(data))) ||
      (!searchBox && needsCover(data));

    if (!shouldPatch) {
      return restaurantFromFirestore(snap.id, data);
    }

    const patch = await resolveMissingMapboxMetadata(snap.id, data);
    if (!patch.coverPhoto && !patch.description) {
      return restaurantFromFirestore(snap.id, data);
    }

    const nextData = { ...data, ...patch };
    try {
      await updateDoc(doc(db!, RESTAURANTS_COLLECTION, snap.id), patch);
      patched += 1;
      console.info(
        `[mapbox-backfill] updated ${snap.id} (${String(data["name"] ?? "?")}): ${Object.keys(patch).join(", ")}`,
      );
    } catch (error) {
      console.error("Couldn't save restaurant Mapbox metadata", snap.id, error);
    }
    const restaurant = restaurantFromFirestore(snap.id, nextData);
    onProgress?.(restaurant);
    return restaurant;
  });

  console.info(`[mapbox-backfill] done: ${patched} restaurant(s) patched of ${docs.length}`);
  return updated;
}

/** Bump when backfill logic changes so a sticky empty session cache is cleared. */
const BACKFILL_GENERATION = 9;

/** One shared backfill per browser session so Discover + store don't double-hit Mapbox. */
let backfillOnce: { generation: number; promise: Promise<Restaurant[]> } | null = null;

export function backfillRestaurantCoversOnce(
  onProgress?: (restaurant: Restaurant) => void,
): Promise<Restaurant[]> {
  if (!backfillOnce || backfillOnce.generation !== BACKFILL_GENERATION) {
    const promise = backfillRestaurantCovers(onProgress).catch((error) => {
      if (backfillOnce?.generation === BACKFILL_GENERATION) backfillOnce = null;
      throw error;
    });
    backfillOnce = { generation: BACKFILL_GENERATION, promise };
  }
  return backfillOnce.promise;
}
