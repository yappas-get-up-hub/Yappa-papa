import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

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
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
}

export default function DiscoverMap({ places, selectedId, onSelect, onOpen }: DiscoverMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const callbacksRef = useRef({ onSelect, onOpen });
  callbacksRef.current = { onSelect, onOpen };

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      attributionControl: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Rebuild markers when the visible places change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const marker of markersRef.current.values()) marker.remove();
    markersRef.current.clear();

    if (places.length === 0) return;

    const bounds: L.LatLngBoundsExpression = [];
    for (const place of places) {
      const icon = L.divIcon({
        className: "map-pin-wrap",
        html: `<div class="map-pin"><span class="map-pin-star">★</span>${
          place.avg > 0 ? place.avg.toFixed(1) : "New"
        }</div>`,
        iconSize: [56, 30],
        iconAnchor: [28, 30],
      });
      const marker = L.marker([place.lat, place.lng], { icon })
        .addTo(map)
        .on("click", () => callbacksRef.current.onSelect(place.id));

      const popup = buildPopup(place, () => callbacksRef.current.onOpen(place.id));
      marker.bindPopup(popup, {
        closeButton: false,
        offset: [0, -26],
        maxWidth: 260,
        keepInView: true,
        autoPanPadding: L.point(24, 24),
      });

      markersRef.current.set(place.id, marker);
      bounds.push([place.lat, place.lng]);
    }

    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [places]);

  // Follow selection: highlight the pin, pan, open its popup.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [id, marker] of markersRef.current) {
      const el = marker.getElement()?.querySelector(".map-pin");
      el?.classList.toggle("is-active", id === selectedId);
    }
    if (!selectedId) return;
    const marker = markersRef.current.get(selectedId);
    if (!marker) return;
    map.panTo(marker.getLatLng(), { animate: true });
    marker.openPopup();
  }, [selectedId, places]);

  return <div ref={containerRef} className="h-[340px] w-full sm:h-[440px]" aria-label="Map of check-ins" />;
}

function buildPopup(place: MapPlace, onOpen: () => void): HTMLElement {
  const root = document.createElement("div");
  root.className = "map-popup";

  const img = document.createElement("img");
  img.src = place.image;
  img.alt = place.name;
  root.appendChild(img);

  const body = document.createElement("div");
  body.className = "map-popup-body";

  const title = document.createElement("p");
  title.className = "map-popup-title";
  title.textContent = place.name;

  const meta = document.createElement("p");
  meta.className = "map-popup-meta";
  meta.textContent = `${place.cuisine} · ${place.neighborhood}`;

  const stats = document.createElement("p");
  stats.className = "map-popup-stats";
  const parts = [
    place.avg > 0 ? `★ ${place.avg.toFixed(1)}` : null,
    `${place.visits} ${place.visits === 1 ? "check-in" : "check-ins"}`,
    place.friends > 0 ? `${place.friends} ${place.friends === 1 ? "friend" : "friends"}` : null,
  ].filter(Boolean);
  stats.textContent = parts.join(" · ");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "map-popup-btn";
  button.textContent = "View restaurant";
  button.addEventListener("click", onOpen);

  body.append(title, meta, stats, button);
  root.appendChild(body);
  return root;
}
