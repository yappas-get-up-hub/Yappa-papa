import { Loader2, MapPin, Navigation, Plus, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  createManualRestaurant,
  ensureRestaurantFromMapbox,
} from "@/lib/ensure-restaurant";
import { priceLabel } from "@/lib/format";
import { getMapboxToken } from "@/lib/mapbox-token";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import {
  mapboxRestaurantDocId,
  nearbyRestaurants,
  NEARBY_RADIUS_KM,
  newSearchSessionToken,
  retrieveRestaurant,
  suggestRestaurants,
  type RestaurantSuggestion,
  type RetrievedRestaurant,
} from "@/lib/restaurant-search";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

type Proximity = { lng: number; lat: number };
type LocationStatus = "idle" | "locating" | "ready" | "denied";

interface RestaurantSearchPickerProps {
  /** Catalog to filter locally (Firestore when signed in, mock when signed out). */
  catalog: Restaurant[];
  selected: Restaurant | undefined;
  onSelect: (restaurant: Restaurant) => void;
  onClear: () => void;
  /**
   * When set, Mapbox Search Box + manual create are enabled and new places
   * are written under this Firebase uid.
   */
  authUid: string | null;
  /** Called after a Mapbox/manual create so the store can cache the restaurant. */
  onRestaurantCreated?: ((restaurant: Restaurant) => void) | undefined;
  /**
   * When set, “Add place manually” opens this callback (e.g. navigate to its
   * own page) instead of expanding an inline form.
   */
  onAddManually?: ((draft: { name: string }) => void) | undefined;
  /** Compact popover layout (feed composer). */
  compact?: boolean | undefined;
  /**
   * Full place-first layout for the check-in flow: taller list, nearby
   * recommendations from the device location, search still available.
   */
  placeFirst?: boolean | undefined;
  className?: string | undefined;
}

function distanceKm(a: Proximity, lat: number, lng: number): number {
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

/** Any https/local cover counts as an avatar (venue photo or Mapbox static pin). */
function isVenueAvatar(url: string): boolean {
  return url.trim().length > 0;
}

function restaurantInitial(name: string): string {
  const letter = name.trim().charAt(0);
  return letter ? letter.toUpperCase() : "?";
}

function formatDistance(km: number): string {
  const miles = km * 0.621371;
  if (miles < 0.1) {
    return `${Math.round(km * 3280.84)} ft`;
  }
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

function PlaceAvatar({
  name,
  image,
  busy = false,
  size = "md",
}: {
  name: string;
  image: string;
  busy?: boolean;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-10 w-10 text-sm" : "h-12 w-12 text-base";
  if (image) {
    return (
      <img
        src={image}
        alt=""
        loading="lazy"
        className={cn("shrink-0 rounded-2xl object-cover shadow-soft", dim)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl font-display font-semibold text-paper shadow-soft venue-cover",
        dim,
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : restaurantInitial(name)}
    </span>
  );
}

export function RestaurantSearchPicker({
  catalog,
  selected,
  onSelect,
  onClear,
  authUid,
  onRestaurantCreated,
  onAddManually,
  compact = false,
  placeFirst = false,
  className,
}: RestaurantSearchPickerProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [mapboxHits, setMapboxHits] = useState<RestaurantSuggestion[]>([]);
  const [nearby, setNearby] = useState<RetrievedRestaurant[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const useManualPage = Boolean(onAddManually);
  const [proximity, setProximity] = useState<Proximity | undefined>();
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const sessionRef = useRef(newSearchSessionToken());
  const inputRef = useRef<HTMLInputElement>(null);
  const canUseMapbox = Boolean(authUid && getMapboxToken());
  const showNearby = placeFirst && canUseMapbox && query.trim().length < 2;

  useEffect(() => {
    if (!canUseMapbox || typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("denied");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProximity({ lng: pos.coords.longitude, lat: pos.coords.latitude });
        setLocationStatus("ready");
      },
      () => setLocationStatus("denied"),
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 12_000 },
    );
  }, [canUseMapbox]);

  useEffect(() => {
    if (!showNearby) {
      setNearby([]);
      setLoadingNearby(false);
      return;
    }
    if (locationStatus === "locating" || locationStatus === "idle") return;
    // Without a GPS fix, skip Mapbox nearby — we only want places that are truly close.
    if (locationStatus !== "ready" || !proximity) {
      setNearby([]);
      setLoadingNearby(false);
      return;
    }

    const controller = new AbortController();
    setLoadingNearby(true);
    void nearbyRestaurants({
      proximity,
      signal: controller.signal,
      limit: compact ? 6 : 15,
      radiusKm: NEARBY_RADIUS_KM,
    })
      .then((places) => {
        if (!controller.signal.aborted) setNearby(places);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Nearby restaurant search failed", error);
        setNearby([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingNearby(false);
      });

    return () => controller.abort();
  }, [showNearby, proximity, locationStatus, compact]);

  useEffect(() => {
    if (!placeFirst || selected || compact) return;
    const handle = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(handle);
  }, [placeFirst, selected, compact]);

  const q = query.trim().toLowerCase();
  const withinNearby = (lat: number, lng: number) => {
    if (!proximity) return false;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return false;
    return distanceKm(proximity, lat, lng) <= NEARBY_RADIUS_KM;
  };

  // Browse (empty query): hard ~800 m radius. Typed search: name match anywhere,
  // sorted by distance when we know it — Mapbox /suggest already biases to proximity.
  const browsingNearby = placeFirst && !q;
  const catalogMatches = catalog
    .filter((r) => {
      if (browsingNearby && !withinNearby(r.lat, r.lng)) return false;
      return !q || `${r.name} ${r.cuisine} ${r.neighborhood} ${r.city}`.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (proximity && Number.isFinite(a.lat) && Number.isFinite(a.lng) && Number.isFinite(b.lat) && Number.isFinite(b.lng)) {
        return distanceKm(proximity, a.lat, a.lng) - distanceKm(proximity, b.lat, b.lng);
      }
      return a.name.localeCompare(b.name);
    })
    .slice(0, compact ? 8 : placeFirst ? (q ? 12 : 20) : 40);

  const nearbyMapboxOnly = nearby.filter((place) => {
    if (proximity && !withinNearby(place.lat, place.lng)) return false;
    const id = mapboxRestaurantDocId(place.mapboxId);
    return !catalog.some((r) => r.id === id);
  });

  useEffect(() => {
    if (!canUseMapbox) {
      setMapboxHits([]);
      setSearching(false);
      return;
    }
    const text = query.trim();
    if (text.length < 2) {
      setMapboxHits([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const handle = window.setTimeout(() => {
      void suggestRestaurants(text, {
        sessionToken: sessionRef.current,
        proximity,
        signal: controller.signal,
        limit: compact ? 6 : 8,
      })
        .then((hits) => {
          if (!controller.signal.aborted) setMapboxHits(hits);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.error("Restaurant search failed", error);
          setMapboxHits([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 280);
    return () => {
      controller.abort();
      window.clearTimeout(handle);
    };
  }, [query, canUseMapbox, proximity, compact]);

  const pickCatalog = (restaurant: Restaurant) => {
    onSelect(restaurant);
    setQuery("");
    setMapboxHits([]);
    setManualOpen(false);
    sessionRef.current = newSearchSessionToken();
  };

  const pickMapbox = async (hit: RestaurantSuggestion) => {
    if (!authUid) return;
    setResolvingId(hit.mapboxId);
    try {
      const place = await retrieveRestaurant(hit.mapboxId, sessionRef.current);
      if (!place) throw new Error("Place details missing");
      const restaurant = await ensureRestaurantFromMapbox(place, authUid);
      onRestaurantCreated?.(restaurant);
      onSelect(restaurant);
      setQuery("");
      setMapboxHits([]);
      setManualOpen(false);
      sessionRef.current = newSearchSessionToken();
    } catch (error) {
      console.error("Couldn't add that restaurant", error);
      toast.error("Couldn't add that restaurant. Try again or add it manually.");
    } finally {
      setResolvingId(null);
    }
  };

  const pickNearby = async (place: RetrievedRestaurant) => {
    if (!authUid) return;
    setResolvingId(place.mapboxId);
    try {
      // Category hits often omit photos — retrieve so the restaurant cover is Mapbox's venue photo.
      const withPhoto =
        place.coverPhoto.trim()
          ? place
          : ((await retrieveRestaurant(place.mapboxId, sessionRef.current)) ?? place);
      const restaurant = await ensureRestaurantFromMapbox(withPhoto, authUid);
      onRestaurantCreated?.(restaurant);
      onSelect(restaurant);
      setQuery("");
      setMapboxHits([]);
      setManualOpen(false);
      sessionRef.current = newSearchSessionToken();
    } catch (error) {
      console.error("Couldn't add that restaurant", error);
      toast.error("Couldn't add that restaurant. Try again or add it manually.");
    } finally {
      setResolvingId(null);
    }
  };

  const submitManual = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authUid) return;
    setManualSaving(true);
    try {
      const restaurant = await createManualRestaurant(
        {
          name: manualName || query,
          city: manualCity,
        },
        authUid,
      );
      onRestaurantCreated?.(restaurant);
      onSelect(restaurant);
      setManualName("");
      setManualCity("");
      setManualOpen(false);
      setQuery("");
      setMapboxHits([]);
      sessionRef.current = newSearchSessionToken();
    } catch (error) {
      console.error("Couldn't create restaurant", error);
      toast.error(error instanceof Error ? error.message : "Couldn't create that place.");
    } finally {
      setManualSaving(false);
    }
  };

  if (selected) {
    const image = resolveRestaurantImage(selected.image);
    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl bg-card p-2.5 pr-3 shadow-soft",
          compact && "rounded-lg border border-border bg-background p-2 shadow-none",
          className,
        )}
      >
        {selected.image ? (
          <img
            src={image}
            alt=""
            width={1024}
            height={1024}
            className={cn("rounded-xl object-cover", compact ? "h-10 w-10 rounded-lg" : "h-16 w-16")}
          />
        ) : (
          <span
            className={cn(
              "flex items-center justify-center rounded-xl text-paper venue-cover",
              compact ? "h-10 w-10 rounded-lg" : "h-16 w-16",
            )}
          >
            <MapPin className={compact ? "h-4 w-4" : "h-5 w-5"} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-semibold", !compact && "font-display text-xl")}>{selected.name}</p>
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            {[selected.neighborhood || selected.city, selected.cuisine, !compact && priceLabel(selected.price)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button type="button" variant={compact ? "ghost" : "soft"} size={compact ? "icon-sm" : "sm"} onClick={onClear} aria-label="Change restaurant">
          {compact ? <X /> : "Change"}
        </Button>
      </div>
    );
  }

  const showMapboxEmpty =
    canUseMapbox && query.trim().length >= 2 && !searching && mapboxHits.length === 0 && catalogMatches.length === 0;
  const showCatalogEmpty =
    !placeFirst && catalogMatches.length === 0 && (!canUseMapbox || query.trim().length < 2);
  const unifiedNearbyCount = catalogMatches.length + nearbyMapboxOnly.length;
  const placeFirstEmpty =
    placeFirst &&
    query.trim().length < 2 &&
    !loadingNearby &&
    locationStatus === "ready" &&
    unifiedNearbyCount === 0;

  const renderCatalogRow = (r: Restaurant) => {
    const rawAvatar = (r.image || "").trim();
    const avatar = isVenueAvatar(rawAvatar) ? resolveRestaurantImage(rawAvatar) : "";
    const km = proximity && withinNearby(r.lat, r.lng) ? distanceKm(proximity, r.lat, r.lng) : null;
    if (placeFirst) {
      return (
        <li key={r.id}>
          <button
            type="button"
            onClick={() => pickCatalog(r)}
            className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-soft transition-[transform,box-shadow] hover:shadow-lift active:scale-[0.99]"
          >
            <PlaceAvatar name={r.name} image={avatar} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-base font-semibold leading-tight">{r.name}</span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {[r.cuisine, r.neighborhood || r.city].filter(Boolean).join(" · ")}
              </span>
            </span>
          </button>
        </li>
      );
    }
    return (
      <li key={r.id}>
        <button
          type="button"
          onClick={() => pickCatalog(r)}
          className={cn(
            "flex w-full items-center gap-3 text-left transition-colors hover:bg-muted",
            compact ? "rounded-md px-2 py-2" : "px-3 py-2.5",
          )}
        >
          <PlaceAvatar name={r.name} image={avatar} size={compact ? "sm" : "md"} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{r.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[r.cuisine, r.neighborhood || r.city, km != null ? formatDistance(km) : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
        </button>
      </li>
    );
  };

  const renderMapboxNearbyRow = (place: RetrievedRestaurant) => {
    const busy = resolvingId === place.mapboxId;
    const saved = catalog.find((r) => r.id === mapboxRestaurantDocId(place.mapboxId));
    const rawAvatar = (saved?.image || place.coverPhoto || "").trim();
    const avatar = isVenueAvatar(rawAvatar) ? resolveRestaurantImage(rawAvatar) : "";
    return (
      <li key={place.mapboxId}>
        <button
          type="button"
          disabled={Boolean(resolvingId)}
          onClick={() => void pickNearby(place)}
          className="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-paper p-3 text-left transition-[transform,background-color] hover:bg-muted/70 active:scale-[0.99] disabled:opacity-60"
        >
          <PlaceAvatar name={place.name} image={avatar} busy={busy} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-base font-semibold leading-tight">{place.name}</span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {[place.cuisine[0], place.placeFormatted || place.address || place.city]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div
      className={cn(
        !placeFirst && "overflow-hidden rounded-2xl border border-border bg-paper",
        compact && "rounded-none border-0 bg-transparent",
        placeFirst && "flex h-full min-h-0 flex-col gap-3",
        className,
      )}
    >
      <label
        className={cn(
          "flex shrink-0 items-center gap-3",
          placeFirst
            ? "h-12 rounded-full border border-border bg-paper px-4 shadow-soft focus-within:ring-2 focus-within:ring-ring"
            : cn("border-b border-border px-4", compact ? "h-11 gap-2 px-3" : "h-12"),
        )}
      >
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!useManualPage && !manualOpen) setManualName(e.target.value);
          }}
          placeholder={placeFirst ? "Search nearby or type a name" : "Search restaurants"}
          aria-label="Search restaurants"
          aria-controls={listId}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {(searching || (showNearby && loadingNearby)) && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
        )}
      </label>

      {placeFirst && (
        <div className="flex shrink-0 items-center gap-2 px-0.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium",
              locationStatus === "ready"
                ? "bg-accent text-accent-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Navigation className="h-3.5 w-3.5 shrink-0" />
            {query.trim().length >= 2
            ? "Search · closer first"
            : locationStatus === "locating"
              ? "Finding nearby…"
              : locationStatus === "ready"
                ? "Within ~0.5 mi"
                : "Location off"}
          </span>
          {query.trim().length < 2 && locationStatus === "ready" && unifiedNearbyCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {unifiedNearbyCount} place{unifiedNearbyCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      <div
        id={listId}
        className={cn(
          "overflow-y-auto no-scrollbar",
          compact ? "max-h-64 p-1" : placeFirst ? "min-h-0 flex-1" : "max-h-72",
        )}
      >
        {placeFirst && query.trim().length < 2 ? (
          <ul className="space-y-2 pb-2">
            {(loadingNearby || locationStatus === "locating") && unifiedNearbyCount === 0 && (
              <li className="flex items-center justify-center gap-2 rounded-2xl bg-muted/50 px-4 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Looking around you…
              </li>
            )}
            {catalogMatches.map((r) => renderCatalogRow(r))}
            {nearbyMapboxOnly.map(renderMapboxNearbyRow)}
            {placeFirstEmpty && (
              <li className="rounded-2xl bg-muted/40 px-4 py-10 text-center text-sm text-muted-foreground">
                No restaurants this close.
                <span className="mt-1 block text-xs">Try searching by name.</span>
              </li>
            )}
            {locationStatus === "denied" && (
              <li className="rounded-2xl bg-muted/40 px-4 py-10 text-center text-sm text-muted-foreground">
                Turn on location for nearby picks,
                <span className="mt-1 block text-xs">or search by name below.</span>
              </li>
            )}
          </ul>
        ) : (
          <>
            {catalogMatches.length > 0 && (
              <ul className={placeFirst ? "space-y-2 pb-2" : undefined}>
                {!compact && !placeFirst && (
                  <li className="px-3 pb-1 pt-2 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    Restaurants
                  </li>
                )}
                {catalogMatches.map((r) => renderCatalogRow(r))}
              </ul>
            )}

            {canUseMapbox && mapboxHits.length > 0 && (
              <ul className={placeFirst ? "mt-2 space-y-2 pb-2" : undefined}>
                {!compact && !placeFirst && (
                  <li className="px-3 pb-1 pt-2 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    From Mapbox
                  </li>
                )}
                {mapboxHits.map((hit) => {
                  const busy = resolvingId === hit.mapboxId;
                  if (placeFirst) {
                    return (
                      <li key={hit.mapboxId}>
                        <button
                          type="button"
                          disabled={Boolean(resolvingId)}
                          onClick={() => void pickMapbox(hit)}
                          className="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-paper p-3 text-left transition-[transform,background-color] hover:bg-muted/70 active:scale-[0.99] disabled:opacity-60"
                        >
                          <PlaceAvatar name={hit.name} image="" busy={busy} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-base font-semibold leading-tight">
                              {hit.name}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {hit.detail || "Place"}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  }
                  return (
                    <li key={hit.mapboxId}>
                      <button
                        type="button"
                        disabled={Boolean(resolvingId)}
                        onClick={() => void pickMapbox(hit)}
                        className={cn(
                          "flex w-full items-center gap-3 text-left transition-colors hover:bg-muted disabled:opacity-60",
                          compact ? "rounded-md px-2 py-2" : "px-3 py-2.5",
                        )}
                      >
                        <PlaceAvatar name={hit.name} image="" busy={busy} size={compact ? "sm" : "md"} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{hit.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{hit.detail || "Place"}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {showCatalogEmpty && !canUseMapbox && (
          <p className={cn("text-sm text-muted-foreground", compact ? "p-4" : "px-4 py-6 text-center")}>
            {catalog.length === 0 ? "Loading restaurants…" : "No matches"}
          </p>
        )}

        {showMapboxEmpty && (
          <p className={cn("text-sm text-muted-foreground", compact ? "px-2 py-3" : "px-4 py-4 text-center")}>
            No nearby matches for “{query.trim()}”.{" "}
            {useManualPage ? "Add it manually." : "Add it manually below."}
          </p>
        )}

        {canUseMapbox && (
          <div className={cn(compact ? "mt-1 p-2" : "p-3")}>
            {useManualPage || !manualOpen ? (
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-start gap-2 px-2 py-2 text-left"
                onClick={() => {
                  if (onAddManually) {
                    onAddManually({ name: query.trim() });
                    return;
                  }
                  setManualOpen(true);
                  setManualName((n) => n || query.trim());
                }}
              >
                <Plus className="h-4 w-4 text-primary" />
                <span>
                  <span className="block font-semibold">Add place manually</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    Use this if Mapbox doesn’t list the restaurant
                  </span>
                </span>
              </Button>
            ) : (
              <form onSubmit={(e) => void submitManual(e)} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">New place</p>
                <input
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Restaurant name"
                  aria-label="Restaurant name"
                  required
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <input
                  value={manualCity}
                  onChange={(e) => setManualCity(e.target.value)}
                  placeholder="City (e.g. Brooklyn, NY)"
                  aria-label="City"
                  required
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={manualSaving || !manualName.trim() || !manualCity.trim()}>
                    {manualSaving ? "Saving…" : "Use this place"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setManualOpen(false)}
                    disabled={manualSaving}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
