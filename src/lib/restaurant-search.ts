import { getMapboxToken } from "@/lib/mapbox-token";

/** A typeahead hit from Mapbox Search Box (coordinates come from /retrieve). */
export interface RestaurantSuggestion {
  mapboxId: string;
  name: string;
  /** Address / place line under the name. */
  detail: string;
  featureType: string;
  /** Canonical Mapbox POI category ids when present. */
  categories: string[];
}

/** Full place details after /retrieve, ready to upsert into Firestore. */
export interface RetrievedRestaurant {
  mapboxId: string;
  name: string;
  address: string;
  placeFormatted: string;
  city: string;
  state: string;
  cuisine: string[];
  lat: number;
  lng: number;
  /** Mapbox/Foursquare venue photo when available; empty when Mapbox has none. */
  coverPhoto: string;
  /** From venue `detailed_description` when Mapbox has one. */
  description: string;
  /** 1–4 from venue `price_level` ($–$$$$), else 1. */
  priceLevel: 1 | 2 | 3 | 4;
}

interface SuggestItem {
  mapbox_id?: string;
  name?: string;
  full_address?: string;
  place_formatted?: string;
  feature_type?: string;
  poi_category?: string[];
  poi_category_ids?: string[];
}

interface RetrieveFeature {
  geometry?: { coordinates?: number[] };
  properties?: {
    mapbox_id?: string;
    name?: string;
    full_address?: string;
    place_formatted?: string;
    feature_type?: string;
    poi_category?: string[];
    poi_category_ids?: string[];
    coordinates?: { longitude?: number; latitude?: number };
    metadata?: {
      primary_photo?: string;
      /** Photo objects (`url`) or bare https strings, depending on the endpoint. */
      photos?: Array<string | { url?: string; thumbnail_url?: string; image?: string }>;
      detailed_description?: string;
      price_level?: string;
      rating?: number;
      popularity?: number;
      delivery?: boolean;
      takeout?: boolean;
      serves_brunch?: boolean;
      serves_lunch?: boolean;
      serves_dinner?: boolean;
      serves_vegan_diet?: boolean;
      serves_vegetarian_diet?: boolean;
      serves_wine?: boolean;
      serves_beer?: boolean;
    };
    context?: {
      place?: { name?: string };
      locality?: { name?: string };
      region?: { name?: string; region_code?: string };
      country?: { name?: string; country_code?: string };
    };
  };
}

/** True for Mapbox Static Images URLs (never use these as restaurant covers). */
export function isMapboxStaticCover(url: string): boolean {
  const value = url.trim();
  return value.includes("api.mapbox.com/styles/") && value.includes("/static/");
}

/**
 * @deprecated Kept for tests/call sites that still import it — covers must use venue photos only.
 * Prefer {@link venuePhotoFromRetrieve} / {@link coverPhotoFromRetrieve}.
 */
export function mapboxStaticCoverUrl(lat: number, lng: number, token: string): string {
  const lon = Number(lng.toFixed(5));
  const la = Number(lat.toFixed(5));
  return `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${lon},${la},14,0/256x256@2x?access_token=${token}`;
}

function httpsUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.startsWith("https://") ? trimmed.slice(0, 2048) : "";
}

/** Venue photo from Search Box / Details metadata (`primary_photo` or `photos[]`). */
export function venuePhotoFromRetrieve(
  properties: NonNullable<RetrieveFeature["properties"]>,
): string {
  const primary = httpsUrl(properties.metadata?.primary_photo);
  if (primary) return primary;

  const photos = properties.metadata?.photos;
  if (!Array.isArray(photos)) return "";
  for (const entry of photos) {
    if (typeof entry === "string") {
      const url = httpsUrl(entry);
      if (url) return url;
      continue;
    }
    if (entry && typeof entry === "object") {
      const record = entry as { url?: unknown; thumbnail_url?: unknown; image?: unknown };
      const url = httpsUrl(record.url) || httpsUrl(record.thumbnail_url) || httpsUrl(record.image);
      if (url) return url;
    }
  }
  return "";
}

/**
 * Restaurant cover from Mapbox location metadata only.
 * Empty when Mapbox has no photo for this place — never a static map image.
 */
export function coverPhotoFromRetrieve(
  properties: NonNullable<RetrieveFeature["properties"]>,
  _lat?: number,
  _lng?: number,
  _token?: string | undefined,
): string {
  return venuePhotoFromRetrieve(properties);
}

/**
 * Mapbox venue "About" text when the partner data includes one.
 * Only `metadata.detailed_description` — empty when Mapbox has no about copy.
 */
export function descriptionFromRetrieve(
  properties: NonNullable<RetrieveFeature["properties"]>,
): string {
  return (properties.metadata?.detailed_description ?? "").trim().slice(0, 500);
}

/** Map Mapbox `$`…`$$$$` (or digit strings) onto the app's 1–4 price scale. */
export function priceLevelFromRetrieve(
  properties: NonNullable<RetrieveFeature["properties"]>,
): 1 | 2 | 3 | 4 {
  const raw = properties.metadata?.price_level?.trim() ?? "";
  if (/^\$+$/.test(raw)) return Math.min(4, Math.max(1, raw.length)) as 1 | 2 | 3 | 4;
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum >= 1 && asNum <= 4) {
    return Math.round(asNum) as 1 | 2 | 3 | 4;
  }
  return 1;
}

export function newSearchSessionToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Firestore doc id for a Mapbox place — stable so repeat check-ins reuse the same restaurant. */
export function mapboxRestaurantDocId(mapboxId: string): string {
  return `mb_${mapboxId.replace(/\//g, "_")}`;
}

function suggestionDetail(item: SuggestItem): string {
  return (item.full_address || item.place_formatted || "").trim();
}

export function formatSuggestion(item: SuggestItem): RestaurantSuggestion | null {
  const mapboxId = item.mapbox_id?.trim();
  const name = item.name?.trim();
  if (!mapboxId || !name) return null;
  return {
    mapboxId,
    name,
    detail: suggestionDetail(item),
    featureType: item.feature_type ?? "poi",
    categories: [
      ...(Array.isArray(item.poi_category_ids) ? item.poi_category_ids : []),
      ...(Array.isArray(item.poi_category) ? item.poi_category : []),
    ].filter((c): c is string => typeof c === "string" && c.length > 0),
  };
}

/** Prefer food-like POIs; still allow other POIs when the query is specific. */
function rankSuggestions(items: RestaurantSuggestion[]): RestaurantSuggestion[] {
  const foody = (s: RestaurantSuggestion) => {
    const blob = `${s.categories.join(" ")} ${s.name}`.toLowerCase();
    return /restaurant|food|cafe|coffee|bar|bakery|pizza|sushi|diner|bistro|grill|eatery|pub/.test(
      blob,
    );
  };
  return [...items].sort((a, b) => Number(foody(b)) - Number(foody(a)));
}

export function parseRetrieveFeature(feature: RetrieveFeature): RetrievedRestaurant | null {
  const properties = feature.properties;
  if (!properties) return null;
  const mapboxId = properties.mapbox_id?.trim();
  const name = properties.name?.trim();
  if (!mapboxId || !name) return null;

  const coords = properties.coordinates;
  const geometry = feature.geometry?.coordinates;
  const lng =
    typeof coords?.longitude === "number"
      ? coords.longitude
      : Array.isArray(geometry) && typeof geometry[0] === "number"
        ? geometry[0]
        : NaN;
  const lat =
    typeof coords?.latitude === "number"
      ? coords.latitude
      : Array.isArray(geometry) && typeof geometry[1] === "number"
        ? geometry[1]
        : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const context = properties.context;
  const city =
    context?.place?.name?.trim() ||
    context?.locality?.name?.trim() ||
    "";
  const isUS = context?.country?.country_code?.toLowerCase() === "us";
  const state =
    (isUS ? context?.region?.region_code : context?.region?.name)?.trim() ||
    context?.region?.name?.trim() ||
    "";

  const cuisine = Array.isArray(properties.poi_category)
    ? properties.poi_category.filter((c): c is string => typeof c === "string").slice(0, 10)
    : [];

  return {
    mapboxId,
    name,
    address: (properties.full_address || "").trim(),
    placeFormatted: (properties.place_formatted || "").trim(),
    city,
    state,
    cuisine,
    lat,
    lng,
    coverPhoto: coverPhotoFromRetrieve(properties, lat, lng, getMapboxToken()),
    description: descriptionFromRetrieve(properties),
    priceLevel: priceLevelFromRetrieve(properties),
  };
}

/**
 * Autocomplete restaurant / POI suggestions via Search Box /suggest.
 * Pass the same sessionToken to retrieveRestaurant to bill as one session.
 */
export async function suggestRestaurants(
  text: string,
  options: {
    sessionToken: string;
    proximity?: { lng: number; lat: number } | undefined;
    signal?: AbortSignal | undefined;
    limit?: number | undefined;
  },
): Promise<RestaurantSuggestion[]> {
  const q = text.trim();
  const token = getMapboxToken();
  if (!token || q.length < 2) return [];

  const params = new URLSearchParams({
    q,
    access_token: token,
    session_token: options.sessionToken,
    language: "en",
    limit: String(Math.min(10, Math.max(1, options.limit ?? 8))),
    types: "poi",
  });
  if (options.proximity) {
    params.set("proximity", `${options.proximity.lng},${options.proximity.lat}`);
  } else {
    params.set("proximity", "ip");
  }

  const response = await fetch(
    `https://api.mapbox.com/search/searchbox/v1/suggest?${params}`,
    { signal: options.signal ?? null },
  );
  if (!response.ok) throw new Error(`Restaurant search failed (${response.status})`);
  const body = (await response.json()) as { suggestions?: SuggestItem[] };
  const seen = new Set<string>();
  const suggestions = (body.suggestions ?? [])
    .map(formatSuggestion)
    .filter((s): s is RestaurantSuggestion => {
      if (!s || seen.has(s.mapboxId)) return false;
      seen.add(s.mapboxId);
      return true;
    });
  return rankSuggestions(suggestions);
}

/** Full details for a suggestion (coordinates + address). */
export async function retrieveRestaurant(
  mapboxId: string,
  sessionToken: string,
  signal?: AbortSignal,
): Promise<RetrievedRestaurant | null> {
  const token = getMapboxToken();
  if (!token || !mapboxId.trim()) return null;

  const params = new URLSearchParams({
    access_token: token,
    session_token: sessionToken,
    language: "en",
    // Photos for the avatar; venue for description / price metadata.
    attribute_sets: "photos,venue",
  });
  const response = await fetch(
    `https://api.mapbox.com/search/searchbox/v1/retrieve/${encodeURIComponent(mapboxId)}?${params}`,
    { signal: signal ?? null },
  );
  if (!response.ok) throw new Error(`Couldn't load that place (${response.status})`);
  const body = (await response.json()) as { features?: RetrieveFeature[] };
  const feature = body.features?.[0];
  return feature ? parseRetrieveFeature(feature) : null;
}

/** Walkable / same-block radius for check-in “near you” (~800m). */
export const NEARBY_RADIUS_KM = 0.8;

/** Mapbox category `radius` is in degrees; ~111.32 km per degree of latitude. */
function radiusDegrees(km: number): number {
  return Math.min(10, Math.max(0.00001, km / 111.32));
}

/**
 * Nearby restaurants from Search Box category search, biased to the user's coordinates
 * (or IP when proximity is omitted). Returns full place details ready to upsert.
 */
export async function nearbyRestaurants(options: {
  proximity?: { lng: number; lat: number } | undefined;
  signal?: AbortSignal | undefined;
  limit?: number | undefined;
  /** Canonical Mapbox category id; defaults to restaurant. */
  category?: string | undefined;
  /** Hard distance cap in km (defaults to {@link NEARBY_RADIUS_KM}). */
  radiusKm?: number | undefined;
}): Promise<RetrievedRestaurant[]> {
  const token = getMapboxToken();
  if (!token) return [];

  const category = (options.category ?? "restaurant").trim() || "restaurant";
  const radiusKm = options.radiusKm ?? NEARBY_RADIUS_KM;
  const params = new URLSearchParams({
    access_token: token,
    language: "en",
    limit: String(Math.min(25, Math.max(1, options.limit ?? 12))),
    radius: String(radiusDegrees(radiusKm)),
  });
  if (options.proximity) {
    params.set("proximity", `${options.proximity.lng},${options.proximity.lat}`);
  } else {
    params.set("proximity", "ip");
  }

  const response = await fetch(
    `https://api.mapbox.com/search/searchbox/v1/category/${encodeURIComponent(category)}?${params}`,
    { signal: options.signal ?? null },
  );
  if (!response.ok) throw new Error(`Nearby restaurant search failed (${response.status})`);
  const body = (await response.json()) as { features?: RetrieveFeature[] };
  const seen = new Set<string>();
  const places: RetrievedRestaurant[] = [];
  for (const feature of body.features ?? []) {
    const place = parseRetrieveFeature(feature);
    if (!place || seen.has(place.mapboxId)) continue;
    if (options.proximity) {
      const km = haversineKm(options.proximity, place.lat, place.lng);
      if (km > radiusKm) continue;
    }
    seen.add(place.mapboxId);
    places.push(place);
  }
  return places;
}

function haversineKm(a: { lat: number; lng: number }, lat: number, lng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat - a.lat);
  const dLng = toRad(lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Load POI metadata without a Search Box suggest session — used to backfill
 * restaurants that were already created from Search Box.
 */
export async function retrieveRestaurantDetails(
  mapboxId: string,
  signal?: AbortSignal,
): Promise<RetrievedRestaurant | null> {
  const token = getMapboxToken();
  if (!token || !mapboxId.trim()) return null;

  const params = new URLSearchParams({
    access_token: token,
    language: "en",
    attribute_sets: "basic,photos,venue",
  });
  const response = await fetch(
    `https://api.mapbox.com/search/details/v1/retrieve/${encodeURIComponent(mapboxId)}?${params}`,
    { signal: signal ?? null },
  );
  if (!response.ok) {
    // Fall back to Search Box retrieve with a fresh session when Details isn't available.
    if (response.status === 404 || response.status === 403) {
      return retrieveRestaurant(mapboxId, newSearchSessionToken(), signal);
    }
    throw new Error(`Couldn't load place details (${response.status})`);
  }
  const body = (await response.json()) as { features?: RetrieveFeature[]; feature?: RetrieveFeature };
  const feature = body.features?.[0] ?? body.feature;
  return feature ? parseRetrieveFeature(feature) : null;
}
