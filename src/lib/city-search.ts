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

const MAPBOX_TOKEN = import.meta.env["VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN"] as
  string | undefined;

/** Looks up cities matching what's been typed so far, using Mapbox geocoding. */
export async function searchCities(text: string, signal?: AbortSignal): Promise<CitySuggestion[]> {
  const q = text.trim();
  if (!MAPBOX_TOKEN || q.length < 2) return [];
  const params = new URLSearchParams({
    q,
    types: "place",
    autocomplete: "true",
    limit: "5",
    language: "en",
    access_token: MAPBOX_TOKEN,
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
