import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";

import { radiusCornerDeltas } from "@/lib/geo-radius";
import { getMapboxToken } from "@/lib/mapbox-token";

/** Initial Discover viewport: about two miles around the viewer. */
export const DISCOVER_RADIUS_MILES = 2;

const DEFAULT_CENTER: [number, number] = [-77.2269, 38.8734];

const MAP_PADDING = { top: 180, bottom: 100, left: 60, right: 60 } as const;
const MAP_PADDING_WITH_PANEL = { ...MAP_PADDING, right: 320 } as const;

export interface MapPlace {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  image: string;
  lat: number;
  lng: number;
  avg: number;
  visits: number;
  friends: number;
}

interface DiscoverMapProps {
  places: MapPlace[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  resetKey: number;
}

/** Square bounds that cover `radiusMiles` in every direction from a point. */
export function boundsForRadiusMiles(
  lng: number,
  lat: number,
  radiusMiles: number,
): mapboxgl.LngLatBounds {
  const { latDelta, lngDelta } = radiusCornerDeltas(lat, radiusMiles);
  return new mapboxgl.LngLatBounds(
    [lng - lngDelta, lat - latDelta],
    [lng + lngDelta, lat + latDelta],
  );
}

function fitPlaces(map: mapboxgl.Map, places: MapPlace[], withPanel: boolean) {
  if (places.length === 0) return;
  const bounds = new mapboxgl.LngLatBounds();
  for (const place of places) bounds.extend([place.lng, place.lat]);
  map.fitBounds(bounds, {
    padding: withPanel ? MAP_PADDING_WITH_PANEL : MAP_PADDING,
    maxZoom: 14,
    duration: 600,
  });
}

function fitUserRadius(map: mapboxgl.Map, lng: number, lat: number) {
  map.fitBounds(boundsForRadiusMiles(lng, lat, DISCOVER_RADIUS_MILES), {
    padding: MAP_PADDING,
    duration: 600,
  });
}

export default function DiscoverMap({ places, selectedId, onSelect, resetKey }: DiscoverMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef(new Map<string, mapboxgl.Marker>());
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const placesRef = useRef(places);
  placesRef.current = places;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const callbackRef = useRef(onSelect);
  callbackRef.current = onSelect;
  const framedInitialRef = useRef(false);
  const geoFailedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const token = getMapboxToken();
    if (!token) {
      setError("A Mapbox public token is needed to display the map.");
      return;
    }
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container,
        accessToken: token,
        style: "mapbox://styles/mapbox/streets-v12",
        center: DEFAULT_CENTER,
        zoom: 12,
        attributionControl: false,
      });
    } catch {
      setError("The map could not start. Please check that WebGL is enabled in your browser.");
      return;
    }
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl(), "bottom-right");
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-left");
    map.on("load", () => { setReady(true); setError(null); });
    map.on("error", (event) => {
      console.error("Mapbox map failed:", event.error?.message);
      if (!map.isStyleLoaded()) setError("Mapbox could not load the map. Check your token permissions and allowed website addresses.");
    });
    map.on("click", () => callbackRef.current(null));
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);
    return () => {
      observer.disconnect();
      for (const marker of markersRef.current.values()) marker.remove();
      markersRef.current.clear();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Open Discover on a ~2-mile radius around the viewer; fall back to all pins if GPS is unavailable.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || framedInitialRef.current) return;

    const showUserDot = (lng: number, lat: number) => {
      const element = document.createElement("div");
      element.className = "discover-user-dot";
      element.setAttribute("aria-label", "Your location");
      userMarkerRef.current?.remove();
      userMarkerRef.current = new mapboxgl.Marker({ element, anchor: "center" })
        .setLngLat([lng, lat])
        .addTo(map);
    };

    const fallbackToPlaces = () => {
      geoFailedRef.current = true;
      const current = placesRef.current;
      if (current.length === 0) return;
      framedInitialRef.current = true;
      fitPlaces(map, current, Boolean(selectedIdRef.current));
    };

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      fallbackToPlaces();
      return;
    }

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled || !mapRef.current) return;
        framedInitialRef.current = true;
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        showUserDot(lng, lat);
        fitUserRadius(mapRef.current, lng, lat);
      },
      () => {
        if (cancelled || !mapRef.current) return;
        fallbackToPlaces();
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 },
    );

    return () => {
      cancelled = true;
    };
  }, [ready]);

  // If GPS failed before places loaded, frame them once they arrive.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || framedInitialRef.current || !geoFailedRef.current) return;
    if (places.length === 0) return;
    framedInitialRef.current = true;
    fitPlaces(map, places, Boolean(selectedId));
  }, [places, ready, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const marker of markersRef.current.values()) marker.remove();
    markersRef.current.clear();
    for (const place of places) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "map-pin-wrap";
      element.setAttribute("aria-label", `${place.name}, ${place.visits} check-ins`);
      const pin = document.createElement("span");
      pin.className = "map-pin";
      pin.textContent = `★ ${place.avg > 0 ? place.avg.toFixed(1) : "New"}`;
      element.appendChild(pin);
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        callbackRef.current(place.id);
      });
      const marker = new mapboxgl.Marker({ element, anchor: "bottom" })
        .setLngLat([place.lng, place.lat]).addTo(map);
      element.setAttribute("role", "button");
      markersRef.current.set(place.id, marker);
    }
  }, [places, ready]);

  // Focus control: reframe to every matching check-in (not the local radius).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || resetKey === 0) return;
    fitPlaces(map, places, Boolean(selectedId));
    // Intentionally keyed on resetKey so search/filter edits do not yank the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- places/selectedId read when Focus fires
  }, [resetKey, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [id, marker] of markersRef.current) {
      marker.getElement().querySelector(".map-pin")?.classList.toggle("is-active", id === selectedId);
      marker.getElement().setAttribute("aria-pressed", String(id === selectedId));
    }
    const marker = selectedId ? markersRef.current.get(selectedId) : undefined;
    // Shift the pin left so it stays visible beside the right-hand detail column.
    if (marker) {
      map.easeTo({
        center: marker.getLngLat(),
        offset: selectedId ? [-160, 0] : [0, 0],
        duration: 300,
        essential: false,
      });
    }
  }, [selectedId, places, ready]);

  return (
    <>
      <div className="absolute inset-0 bg-muted">
        <div ref={containerRef} className="h-full w-full" aria-label="Map of restaurant check-ins" />
      </div>
      {(!ready || error) && (
        <div role={error ? "alert" : "status"} className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
          <p className="max-w-sm rounded-lg bg-paper px-5 py-3 text-center text-sm text-muted-foreground shadow-soft">
            {error ?? "Loading the map…"}
          </p>
        </div>
      )}
    </>
  );
}
