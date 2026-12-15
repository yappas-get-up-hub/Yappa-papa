import { getMapboxToken } from "@/lib/mapbox-token";

/** A city suggestion for the profile Location field. */
export interface CitySuggestion {
  id: string;
  /** What goes in the field, e.g. "Brooklyn, NY" or "Paris, France". */
  label: string;
  /** Fuller context shown under the label, e.g. "New York, United States". */
  detail: string;
}

interface MapboxFeature {
  id?: string;
  properties?: {
    mapbox_id?: string;
    name?: string;
    place_formatted?: string;
    context?: {
      region?: { name?: string; region_code?: string };
      country?: { name?: string; country_code?: string };
    };
  };
}

/** US cities read "City, ST"; elsewhere "City, Country". */
export function formatCity(feature: MapboxFeature): CitySuggestion | null {
  const properties = feature.properties;
  const name = properties?.name?.trim();
  if (!name) return null;
  const region = properties?.context?.region;
  const country = properties?.context?.country;
  const isUS = country?.country_code?.toLowerCase() === "us";
  const suffix = isUS ? region?.region_code || region?.name : country?.name || region?.name;
  return {
    id: properties?.mapbox_id ?? feature.id ?? name,
    label: suffix ? `${name}, ${suffix}` : name,
    detail: properties?.place_formatted ?? "",
  };
}

export type ReverseGeocodeResult = {
  city: string;
  state: string;
  address: string;
  placeFormatted: string;
};

/** Turns map coordinates into city / address fields for a manual place. */
export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<ReverseGeocodeResult | null> {
  const token = getMapboxToken();
  if (!token || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const params = new URLSearchParams({
    longitude: String(lng),
    latitude: String(lat),
    language: "en",
    access_token: token,
  });
  try {
    const response = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?${params}`, {
      signal: signal ?? null,
    });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      features?: Array<{
        properties?: {
          name?: string;
          full_address?: string;
          place_formatted?: string;
          feature_type?: string;
          context?: {
            place?: { name?: string };
            locality?: { name?: string };
            region?: { name?: string; region_code?: string };
            address?: { name?: string; address_number?: string; street_name?: string };
          };
        };
      }>;
    };
    const features = body.features ?? [];
    if (features.length === 0) return null;

    const first = features[0]?.properties;
    const placeFeature = features.find((f) => f.properties?.feature_type === "place");
    const localityFeature = features.find((f) => f.properties?.feature_type === "locality");
    const context = first?.context;
    const city =
      placeFeature?.properties?.name?.trim() ||
      localityFeature?.properties?.name?.trim() ||
      context?.place?.name?.trim() ||
      context?.locality?.name?.trim() ||
      first?.name?.trim() ||
      "Unknown";
    const state = (context?.region?.region_code || context?.region?.name || "").trim();
    const addressFromContext = [context?.address?.address_number, context?.address?.street_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    const address =
      addressFromContext ||
      (first?.feature_type === "address" ? first.name?.trim() || "" : "") ||
      "";
    const placeFormatted =
      first?.place_formatted?.trim() ||
      first?.full_address?.trim() ||
      [city, state].filter(Boolean).join(", ");

    return {
      city: city.slice(0, 100) || "Unknown",
      state: state.slice(0, 40),
      address: address.slice(0, 300),
      placeFormatted: placeFormatted.slice(0, 300),
    };
  } catch {
    return null;
  }
}

/** Looks up cities matching what's been typed so far, using Mapbox geocoding. */
export async function searchCities(text: string, signal?: AbortSignal): Promise<CitySuggestion[]> {
  const q = text.trim();
  const token = getMapboxToken();
  if (!token || q.length < 2) return [];
  const params = new URLSearchParams({
    q,
    types: "place",
    autocomplete: "true",
    limit: "5",
    language: "en",
    access_token: token,
  });
  const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`, {
    signal: signal ?? null,
  });
  if (!response.ok) throw new Error(`City search failed (${response.status})`);
  const body = (await response.json()) as { features?: MapboxFeature[] };
  const seen = new Set<string>();
  return (body.features ?? []).map(formatCity).filter((city): city is CitySuggestion => {
    if (!city || seen.has(city.label)) return false;
    seen.add(city.label);
    return true;
  });
}
