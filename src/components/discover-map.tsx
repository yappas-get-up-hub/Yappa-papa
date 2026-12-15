import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";

import { getMapboxToken } from "@/lib/mapbox-token";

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

export default function DiscoverMap({ places, selectedId, onSelect, resetKey }: DiscoverMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef(new Map<string, mapboxgl.Marker>());
  const callbackRef = useRef(onSelect);
  callbackRef.current = onSelect;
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
        center: [-77.2269, 38.8734],
        zoom: 11,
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
      map.remove();
      mapRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || places.length === 0) return;
    const bounds = new mapboxgl.LngLatBounds();
    for (const place of places) bounds.extend([place.lng, place.lat]);
    map.fitBounds(bounds, {
      padding: { top: 180, bottom: 100, left: 60, right: 320 },
      maxZoom: 14,
      duration: 0,
    });
  }, [places, ready, resetKey]);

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
