import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";

import { getMapboxToken } from "@/lib/mapbox-token";
import { cn } from "@/lib/utils";

const DEFAULT_CENTER: [number, number] = [-77.0369, 38.9072];

export type PinCoords = { lat: number; lng: number };

interface PinDropMapProps {
  value: PinCoords | null;
  onChange: (coords: PinCoords) => void;
  className?: string | undefined;
}

/** Mapbox map where the user taps (or drags the marker) to set a place pin. */
export default function PinDropMap({ value, onChange, className }: PinDropMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const token = getMapboxToken();
    if (!token) {
      setError("A Mapbox public token is needed to drop a pin.");
      return;
    }

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container,
        accessToken: token,
        style: "mapbox://styles/mapbox/streets-v12",
        center: value ? [value.lng, value.lat] : DEFAULT_CENTER,
        zoom: value ? 15 : 11,
        attributionControl: false,
      });
    } catch {
      setError("The map could not start. Check that WebGL is enabled.");
      return;
    }

    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-left");

    const placePin = (lng: number, lat: number, announce: boolean) => {
      if (!markerRef.current) {
        const marker = new mapboxgl.Marker({ color: "#c45c26", draggable: true })
          .setLngLat([lng, lat])
          .addTo(map);
        marker.on("dragend", () => {
          const next = marker.getLngLat();
          onChangeRef.current({ lat: next.lat, lng: next.lng });
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLngLat([lng, lat]);
      }
      if (announce) onChangeRef.current({ lat, lng });
    };

    map.on("load", () => {
      setReady(true);
      setError(null);
      if (value) {
        placePin(value.lng, value.lat, false);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lng = pos.coords.longitude;
            const lat = pos.coords.latitude;
            map.jumpTo({ center: [lng, lat], zoom: 15 });
            placePin(lng, lat, true);
          },
          () => {
            // Keep the default center; user can still tap to place a pin.
          },
          { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 },
        );
      }
    });

    map.on("click", (event) => {
      placePin(event.lngLat.lng, event.lngLat.lat, true);
    });

    map.on("error", (event) => {
      console.error("Mapbox pin map failed:", event.error?.message);
      if (!map.isStyleLoaded()) {
        setError("Mapbox could not load the map. Check your token permissions.");
      }
    });

    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount once; pin updates sync via the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !ready || !value) return;
    const current = marker?.getLngLat();
    if (current && Math.abs(current.lat - value.lat) < 1e-7 && Math.abs(current.lng - value.lng) < 1e-7) {
      return;
    }
    if (!marker) {
      const next = new mapboxgl.Marker({ color: "#c45c26", draggable: true })
        .setLngLat([value.lng, value.lat])
        .addTo(map);
      next.on("dragend", () => {
        const lngLat = next.getLngLat();
        onChangeRef.current({ lat: lngLat.lat, lng: lngLat.lng });
      });
      markerRef.current = next;
    } else {
      marker.setLngLat([value.lng, value.lat]);
    }
  }, [value, ready]);

  return (
    <div
      className={cn(
        "relative min-h-0 overflow-hidden rounded-2xl border border-border bg-muted",
        className,
      )}
    >
      <div ref={containerRef} className="h-full min-h-0 w-full" aria-label="Drop a pin on the map" />
      {error && (
        <p className="absolute inset-x-0 bottom-0 bg-background/90 px-3 py-2 text-center text-xs text-destructive">
          {error}
        </p>
      )}
      {!error && !value && (
        <p className="pointer-events-none absolute inset-x-0 top-3 text-center">
          <span className="rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft">
            Tap the map to drop a pin
          </span>
        </p>
      )}
    </div>
  );
}
