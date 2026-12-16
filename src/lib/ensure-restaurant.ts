import {
  collection,
  doc,
  GeoPoint,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { getMapboxToken } from "@/lib/mapbox-token";
import {
  isMapboxStaticCover,
  mapboxRestaurantDocId,
  retrieveRestaurantDetails,
  type RetrievedRestaurant,
} from "@/lib/restaurant-search";
import {
  RESTAURANTS_COLLECTION,
  restaurantFromFirestore,
} from "@/lib/top-restaurants";
import type { Restaurant } from "@/lib/types";

/** Best-effort city → coordinates so manual places still land on Discover. */
async function geocodeCity(city: string, state?: string): Promise<{ lat: number; lng: number } | null> {
  const token = getMapboxToken();
  const q = [city, state].filter(Boolean).join(", ").trim();
  if (!token || q.length < 2) return null;
  const params = new URLSearchParams({
    q,
    types: "place,locality",
    limit: "1",
    language: "en",
    access_token: token,
  });
  try {
    const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`);
    if (!response.ok) return null;
    const body = (await response.json()) as {
      features?: { geometry?: { coordinates?: number[] } }[];
    };
    const coords = body.features?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coords) || typeof coords[0] !== "number" || typeof coords[1] !== "number") {
      return null;
    }
    return { lng: coords[0], lat: coords[1] };
  } catch {
    return null;
  }
}

export interface ManualRestaurantInput {
  name: string;
  city: string;
  state?: string | undefined;
  cuisine?: string | undefined;
  priceLevel?: 1 | 2 | 3 | 4 | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  address?: string | undefined;
}

function requireDb() {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  return db;
}

/** Prefer a real Mapbox venue photo; never keep a static-map URL as the cover. */
function mapboxVenueCover(...candidates: string[]): string {
  for (const candidate of candidates) {
    const value = candidate.trim();
    if (value && !isMapboxStaticCover(value)) return value.slice(0, 2048);
  }
  return "";
}

/** Fields written for a Mapbox-backed restaurant (matches firestore.rules create). */
export function mapboxRestaurantFields(place: RetrievedRestaurant, createdBy: string) {
  return {
    name: place.name.slice(0, 120),
    cuisine: place.cuisine.slice(0, 10),
    city: (place.city || place.placeFormatted || "Unknown").slice(0, 100),
    state: place.state.slice(0, 40),
    priceLevel: place.priceLevel,
    // New Mapbox restaurants always store the venue photo (never a static map).
    coverPhoto: mapboxVenueCover(place.coverPhoto),
    description: (place.description || "").slice(0, 500),
    address: (place.address || place.placeFormatted).slice(0, 300),
    placeFormatted: place.placeFormatted.slice(0, 300),
    location: new GeoPoint(place.lat, place.lng),
    mapboxId: place.mapboxId.slice(0, 256),
    source: "mapbox" as const,
    createdBy,
  };
}

/** Fields written for a manually added restaurant. */
export function manualRestaurantFields(input: ManualRestaurantInput, createdBy: string) {
  const name = input.name.trim().slice(0, 120);
  const city = input.city.trim().slice(0, 100);
  const state = (input.state ?? "").trim().slice(0, 40);
  const cuisine = input.cuisine?.trim()
    ? [input.cuisine.trim().slice(0, 40)]
    : [];
  const priceLevel = Math.min(4, Math.max(1, input.priceLevel ?? 1));
  const hasCoords =
    typeof input.lat === "number" &&
    typeof input.lng === "number" &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng);
  return {
    name,
    cuisine,
    city: city || "Unknown",
    state,
    priceLevel,
    coverPhoto: "",
    description: "",
    address: (input.address ?? "").trim().slice(0, 300),
    placeFormatted: [city, state].filter(Boolean).join(", ").slice(0, 300),
    location: hasCoords ? new GeoPoint(input.lat!, input.lng!) : new GeoPoint(0, 0),
    source: "manual" as const,
    createdBy,
  };
}

/**
 * Returns the existing Firestore restaurant for this Mapbox place, or creates it.
 * Doc id is deterministic (`mb_{mapboxId}`) so later check-ins reuse the same place.
 * Cover is always the Mapbox venue photo when Search Box / Details provides one.
 */
export async function ensureRestaurantFromMapbox(
  place: RetrievedRestaurant,
  createdBy: string,
): Promise<Restaurant> {
  const database = requireDb();
  const id = mapboxRestaurantDocId(place.mapboxId);
  const ref = doc(database, RESTAURANTS_COLLECTION, id);

  // Always enrich from Mapbox so new restaurants get the venue photo + about text.
  let resolved = place;
  try {
    const detailed = await retrieveRestaurantDetails(place.mapboxId);
    if (detailed) {
      resolved = {
        ...place,
        description: place.description.trim() || detailed.description,
        coverPhoto: mapboxVenueCover(place.coverPhoto, detailed.coverPhoto),
        priceLevel: place.priceLevel !== 1 ? place.priceLevel : detailed.priceLevel,
      };
    } else {
      resolved = { ...place, coverPhoto: mapboxVenueCover(place.coverPhoto) };
    }
  } catch (error) {
    console.error("Couldn't enrich Mapbox place details", error);
    resolved = { ...place, coverPhoto: mapboxVenueCover(place.coverPhoto) };
  }

  const existing = await getDoc(ref);
  if (existing.exists()) {
    const data = existing.data() as Record<string, unknown>;
    const currentCover = typeof data["coverPhoto"] === "string" ? data["coverPhoto"] : "";
    const currentDescription = typeof data["description"] === "string" ? data["description"] : "";
    const patch: Record<string, string> = {};
    const nextCover = resolved.coverPhoto;
    const coverIsStatic = isMapboxStaticCover(currentCover);
    const nextIsVenue = Boolean(nextCover) && !isMapboxStaticCover(nextCover);
    // Only venue photos from Mapbox metadata. Clear static-map placeholders.
    if (nextIsVenue && nextCover !== currentCover) {
      patch["coverPhoto"] = nextCover;
    } else if (coverIsStatic) {
      patch["coverPhoto"] = "";
    }
    if (!currentDescription && resolved.description) {
      patch["description"] = resolved.description.slice(0, 500);
    }
    // Backfill Mapbox photo / venue description on older docs that were created without them.
    if (Object.keys(patch).length > 0) {
      try {
        await updateDoc(ref, patch);
        return restaurantFromFirestore(existing.id, { ...data, ...patch });
      } catch (error) {
        console.error("Couldn't update restaurant Mapbox metadata", error);
      }
    }
    return restaurantFromFirestore(existing.id, data);
  }
  const fields = mapboxRestaurantFields(resolved, createdBy);
  await setDoc(ref, {
    ...fields,
    createdAt: serverTimestamp(),
  });
  return restaurantFromFirestore(id, fields as unknown as Record<string, unknown>);
}

/** Creates a restaurant the user typed in when Mapbox had no useful match. */
export async function createManualRestaurant(
  input: ManualRestaurantInput,
  createdBy: string,
): Promise<Restaurant> {
  const database = requireDb();
  const name = input.name.trim();
  const city = input.city.trim();
  if (!name) throw new Error("A restaurant name is required.");
  if (!city) throw new Error("A city is required.");

  let lat = input.lat;
  let lng = input.lng;
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    const geo = await geocodeCity(city, input.state);
    if (geo) {
      lat = geo.lat;
      lng = geo.lng;
    } else {
      lat = 0;
      lng = 0;
    }
  }

  const ref = doc(collection(database, RESTAURANTS_COLLECTION));
  const fields = manualRestaurantFields({ ...input, lat, lng }, createdBy);
  await setDoc(ref, {
    ...fields,
    createdAt: serverTimestamp(),
  });
  return restaurantFromFirestore(ref.id, fields as unknown as Record<string, unknown>);
}
