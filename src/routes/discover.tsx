import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Bookmark, Focus, MapPin, Search, X } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";

import { CheckInActions } from "@/components/check-in-actions";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { ASPECTS, formatDate, priceLabel, restaurantStats } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useDiscoverData } from "@/lib/use-discover-data";
import { restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import { userSlug } from "@/lib/user-slug";
import type { User } from "@/lib/types";

const DiscoverMap = lazy(() => import("@/components/discover-map"));

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Yappas" },
      { name: "description", content: "Explore every restaurant check-in on Yappas’s full Mapbox map." },
      { property: "og:title", content: "Discover — Yappas" },
      { property: "og:description", content: "Explore every restaurant check-in on Yappas’s full Mapbox map." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { user: authUser } = useAuth();
  const { state, isSaved, toggleSave } = useStore();
  const { status, error, data, viewer, reload } = useDiscoverData();
  const restaurants = data?.restaurants ?? [];
  const firestoreCheckIns = data?.checkIns ?? [];
  const users = data?.users ?? [];
  const following = viewer?.following ?? [];
  const viewerId = viewer?.id;
  const isYou = (userId: string) =>
    userId === viewerId ||
    userId === authUser?.uid ||
    userId === "me" ||
    userId === state.currentUserId;

  // Discover fetches Firestore once; the store still has your own check-ins (userId "me").
  // Merge so the map panel shows the same reviews as the restaurant page.
  const checkIns = useMemo(() => {
    const byId = new Map(firestoreCheckIns.map((checkIn) => [checkIn.id, checkIn]));
    const restaurantIds = new Set(restaurants.map((restaurant) => restaurant.id));
    for (const checkIn of state.checkIns) {
      // Skip sample-feed mock posts (c1, c2, …); real Firestore ids look different.
      if (/^c\d+$/.test(checkIn.id)) continue;
      const existing = byId.get(checkIn.id);
      if (existing) {
        // Prefer store review/photos when Firestore is missing them (stale fetch / local post).
        if (
          (!existing.review && checkIn.review) ||
          (existing.photos.length === 0 && checkIn.photos.length > 0)
        ) {
          byId.set(checkIn.id, {
            ...existing,
            review: existing.review || checkIn.review,
            photos: existing.photos.length > 0 ? existing.photos : checkIn.photos,
          });
        }
        continue;
      }
      const owned =
        checkIn.userId === "me" ||
        checkIn.userId === state.currentUserId ||
        (authUser?.uid != null && checkIn.userId === authUser.uid);
      if (!owned || !restaurantIds.has(checkIn.restaurantId)) continue;
      byId.set(checkIn.id, {
        ...checkIn,
        userId: authUser?.uid ?? checkIn.userId,
      });
    }
    return [...byId.values()];
  }, [firestoreCheckIns, state.checkIns, state.currentUserId, authUser?.uid, restaurants]);

  const [query, setQuery] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const enriched = useMemo(
    () =>
      restaurants
        .map((r) => {
          const stats = restaurantStats(checkIns, r.id);
          return {
            ...r,
            avg: stats.avg,
            visits: stats.visits.length,
            friends: new Set(
              stats.visits.filter((v) => following.includes(v.userId)).map((v) => v.userId),
            ).size,
          };
        })
        .filter(
          (r) =>
            r.visits > 0 &&
            Number.isFinite(r.lat) &&
            Number.isFinite(r.lng) &&
            !(r.lat === 0 && r.lng === 0),
        ),
    [restaurants, checkIns, following],
  );

  const cuisines = useMemo(() => Array.from(new Set(enriched.map((r) => r.cuisine))), [enriched]);
  const places = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(
      (r) =>
        (!cuisine || r.cuisine === cuisine) &&
        (!q || [r.name, r.cuisine, r.neighborhood, ...r.tags].some((s) => s.toLowerCase().includes(q))),
    );
  }, [enriched, query, cuisine]);

  const selected = places.find((place) => place.id === selectedId);
  const selectedStats = selected ? restaurantStats(checkIns, selected.id) : null;
  const selectedVisits = selectedStats
    ? [...selectedStats.visits].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
  const yourVisit = selectedVisits.find((visit) => isYou(visit.userId));
  const selectedPhotos = selectedVisits.flatMap((visit) => visit.photos);
  const resolvePerson = (userId: string) => {
    if (isYou(userId) && viewer) return viewer;
    return users.find((u) => u.firestoreId === userId || u.id === userId);
  };
  const friendVisitors: User[] = selectedStats
    ? selectedStats.visitorIds
        .map((id) => resolvePerson(id))
        .filter((person): person is User => Boolean(person))
        .filter(
          (person) =>
            isYou(person.id) ||
            isYou(person.firestoreId ?? "") ||
            following.includes(person.id) ||
            (person.firestoreId != null && following.includes(person.firestoreId)),
        )
    : [];
  const saved = selected ? isSaved(selected.id) : false;

  const mapLoading = (
    <div className="absolute inset-0 flex items-center justify-center bg-muted text-sm text-muted-foreground">
      Loading the map…
    </div>
  );

  const statusMessage =
    status === "loading"
      ? "Loading check-ins from Firestore…"
      : status === "error"
        ? error
        : places.length === 0
          ? restaurants.length === 0
            ? "No restaurants with check-ins yet."
            : "No matches — try another search."
          : `${places.length} places · ${places.reduce((total, place) => total + place.visits, 0)} check-ins`;

  return (
    <section className="discover-map-page relative isolate overflow-hidden" aria-label="Discover check-ins">
      <ClientOnly fallback={mapLoading}>
        <Suspense fallback={mapLoading}>
          <DiscoverMap
            places={places}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            resetKey={resetKey}
          />
        </Suspense>
      </ClientOnly>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-4 sm:p-6">
        <div className="pointer-events-auto px-4 sm:max-w-lg sm:px-0">
          <div className="flex items-center gap-3">
            <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-paper px-4 shadow-soft focus-within:ring-2 focus-within:ring-ring">
              <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedId(null);
                }}
                placeholder="Restaurants, cuisines, neighborhoods"
                className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                aria-label="Search restaurants"
              />
              {query && (
                <Button variant="ghost" size="icon-sm" onClick={() => setQuery("")} aria-label="Clear search">
                  <X />
                </Button>
              )}
            </label>
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              title="Show all matching check-ins"
              aria-label="Show all matching check-ins"
              onClick={() => {
                setSelectedId(null);
                setResetKey((value) => value + 1);
              }}
            >
              <Focus />
            </Button>
          </div>
        </div>
        {/* Cuisine pills: full-bleed scroll on mobile, not clipped to the search column */}
        <div className="pointer-events-auto no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:max-w-lg sm:px-0">
          <Button
            size="sm"
            className="shrink-0"
            variant={cuisine === null ? "ink" : "outline"}
            aria-pressed={cuisine === null}
            onClick={() => {
              setCuisine(null);
              setSelectedId(null);
            }}
          >
            All
          </Button>
          {cuisines.map((item) => (
            <Button
              key={item}
              size="sm"
              className="shrink-0"
              variant={cuisine === item ? "ink" : "outline"}
              aria-pressed={cuisine === item}
              onClick={() => {
                setCuisine(cuisine === item ? null : item);
                setSelectedId(null);
              }}
            >
              {item}
            </Button>
          ))}
        </div>
        <div className="pointer-events-auto mt-2 px-4 sm:max-w-lg sm:px-0">
          <p
            role="status"
            className={`inline-block rounded-lg bg-paper/95 px-3 py-1.5 text-xs shadow-soft ${
              status === "error" ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {statusMessage}
          </p>
        </div>
      </div>

      {selected && selectedStats && (
        <aside
          aria-label={`${selected.name} details`}
          className="pointer-events-auto absolute inset-x-3 bottom-[calc(5.25rem+max(0.75rem,env(safe-area-inset-bottom)))] z-30 flex w-auto flex-col overflow-hidden rounded-2xl border border-border bg-paper shadow-lift sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-6 sm:w-[26rem]"
        >
          {/* Mobile: compact card — no scroll, key facts only */}
          <div className="sm:hidden">
            <div className="flex gap-3 p-3">
              {selected.image ? (
                <img
                  src={selected.image}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <span className="h-20 w-20 shrink-0 rounded-xl venue-cover" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {selected.cuisine} · {priceLabel(selected.price)}
                    </p>
                    <h2 className="mt-0.5 truncate text-base font-semibold leading-tight">
                      {selected.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {selected.neighborhood}
                      {selected.city ? `, ${selected.city}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="-mr-1 -mt-1 shrink-0"
                    aria-label="Close restaurant"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setSelectedId(null);
                    }}
                  >
                    <X />
                  </Button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-display text-xl font-semibold tabular-nums leading-none">
                    {selectedStats.avg > 0 ? selectedStats.avg.toFixed(1) : "—"}
                  </span>
                  <Stars value={selectedStats.avg} size={12} />
                  <span className="text-[11px] text-muted-foreground">
                    {selectedVisits.length} check-in{selectedVisits.length === 1 ? "" : "s"}
                    {friendVisitors.length > 0
                      ? ` · ${friendVisitors.length} friend${friendVisitors.length === 1 ? "" : "s"}`
                      : ""}
                  </span>
                </div>
              </div>
            </div>
            {friendVisitors.length > 0 && (
              <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2">
                <div className="flex -space-x-2">
                  {friendVisitors.slice(0, 5).map((person) => (
                    <UserAvatar
                      key={person.id}
                      user={person}
                      size="sm"
                      className="ring-2 ring-paper"
                    />
                  ))}
                </div>
                <p className="min-w-0 truncate text-xs text-muted-foreground">
                  {friendVisitors
                    .slice(0, 3)
                    .map((person) =>
                      isYou(person.id) || isYou(person.firestoreId ?? "")
                        ? "You"
                        : person.name.split(" ")[0] || "Friend",
                    )
                    .join(", ")}
                  {friendVisitors.length > 3 ? ` +${friendVisitors.length - 3}` : ""}
                </p>
              </div>
            )}
            {selected.blurb ? (
              <p className="line-clamp-2 border-t border-border/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                {selected.blurb}
              </p>
            ) : null}
            <div className="flex gap-2 border-t border-border/60 p-3">
              <Button asChild size="sm" className="flex-1">
                <Link
                  to="/restaurants/$restaurantSlug"
                  params={{ restaurantSlug: restaurantSlug(selected) }}
                >
                  View <ArrowUpRight />
                </Link>
              </Button>
              <Button
                size="sm"
                variant={saved ? "secondary" : "outline"}
                className="px-3"
                onClick={() => toggleSave(selected.id)}
                aria-pressed={saved}
                aria-label={saved ? "Remove from saved" : "Want to go"}
              >
                <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
              </Button>
            </div>
          </div>

          {/* Desktop: full detail panel */}
          <div className="hidden h-full min-h-0 flex-col sm:flex">
            <div className="relative shrink-0 venue-cover">
              {selected.image ? (
                <img
                  src={selected.image}
                  alt={selected.name}
                  className="h-52 w-full object-cover"
                />
              ) : (
                <div className="h-52 w-full venue-cover" aria-hidden />
              )}
              <div className="photo-fade pointer-events-none absolute inset-0" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-paper">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] opacity-90">
                  {selected.cuisine} · {priceLabel(selected.price)}
                </p>
                <h2 className="mt-1 text-2xl font-semibold leading-tight">{selected.name}</h2>
                <p className="mt-1.5 flex items-center gap-1 text-xs opacity-90">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {selected.neighborhood}
                  {selected.city ? `, ${selected.city}` : ""}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-3 top-3 z-10 bg-paper/90 backdrop-blur hover:bg-paper"
                aria-label="Close restaurant"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setSelectedId(null);
                }}
              >
                <X />
              </Button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <div className="flex gap-2">
                <Button asChild size="sm" className="flex-1">
                  <Link
                    to="/restaurants/$restaurantSlug"
                    params={{ restaurantSlug: restaurantSlug(selected) }}
                  >
                    View restaurant <ArrowUpRight />
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant={saved ? "secondary" : "outline"}
                  onClick={() => toggleSave(selected.id)}
                  aria-pressed={saved}
                >
                  <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
                  {saved ? "Saved" : "Want to go"}
                </Button>
              </div>

              {selected.blurb ? (
                <section aria-label="About">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    About
                  </h3>
                  <p className="mt-1.5 font-display text-base leading-relaxed text-foreground/90">
                    {selected.blurb}
                  </p>
                </section>
              ) : null}

              {yourVisit && (
                <section className="rounded-2xl border border-border bg-muted/60 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="text-sm font-semibold">Your review</h3>
                        <Stars value={yourVisit.rating} size={12} />
                        <span className="text-[11px] text-muted-foreground">
                          {formatDate(yourVisit.visitDate)}
                        </span>
                      </div>
                      {yourVisit.review ? (
                        <p className="mt-2 text-sm leading-relaxed text-foreground/85">
                          {yourVisit.review}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">
                          You checked in without a written review.
                        </p>
                      )}
                    </div>
                    <CheckInActions
                      checkIn={yourVisit}
                      restaurantName={selected.name}
                      aria-label="Options for your check-in"
                      onRemoved={() => {
                        reload();
                        setSelectedId(null);
                      }}
                      onEdited={() => reload()}
                    />
                  </div>
                </section>
              )}

              {selected.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selected.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {selectedVisits.length > 0 && (
                <section className="rounded-2xl bg-muted/60 p-4">
                  <div className="flex items-center gap-4">
                    <span className="font-display text-4xl font-semibold leading-none tabular-nums">
                      {selectedStats.avg.toFixed(1)}
                    </span>
                    <div>
                      <Stars value={selectedStats.avg} size={14} />
                      <p className="mt-1 text-xs text-muted-foreground">
                        {selectedVisits.length} check-in{selectedVisits.length > 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <h3 className="mb-2 mt-4 text-xs font-semibold">Papa rating</h3>
                  <dl className="space-y-2">
                    {ASPECTS.map(({ key, label }) => (
                      <div key={key} className="flex items-center gap-2 text-xs">
                        <dt className="w-20 shrink-0 font-medium">{label}</dt>
                        <dd
                          className="flex flex-1 gap-0.5"
                          aria-label={`${label} ${selectedStats.aspects[key].toFixed(1)} of 5`}
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className="relative inline-block h-4 w-4 shrink-0 text-sm leading-4"
                              aria-hidden="true"
                            >
                              <span className="absolute inset-0 opacity-25 grayscale">🥔</span>
                              <span
                                className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap"
                                style={{
                                  width: `${Math.max(0, Math.min(1, selectedStats.aspects[key] - (n - 1))) * 100}%`,
                                }}
                              >
                                🥔
                              </span>
                            </span>
                          ))}
                        </dd>
                        <span className="w-7 text-right tabular-nums text-muted-foreground">
                          {selectedStats.aspects[key].toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {friendVisitors.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Friends who&apos;ve been</h3>
                  <div className="flex flex-wrap gap-2">
                    {friendVisitors.map((person) => {
                      const you = isYou(person.id) || isYou(person.firestoreId ?? "");
                      const content = (
                        <>
                          <UserAvatar user={person} size="sm" />
                          <span className="text-xs font-semibold">
                            {you ? "You" : person.name.split(" ")[0] || "Member"}
                          </span>
                        </>
                      );
                      return person.firestoreId ? (
                        <Link
                          key={person.id}
                          to="/people/$uid"
                          params={{ uid: person.firestoreId }}
                          className="flex items-center gap-2 rounded-full bg-card py-1 pl-1 pr-3 shadow-soft"
                        >
                          {content}
                        </Link>
                      ) : (
                        <Link
                          key={person.id}
                          to="/users/$userSlug"
                          params={{ userSlug: userSlug(person) }}
                          className="flex items-center gap-2 rounded-full bg-card py-1 pl-1 pr-3 shadow-soft"
                        >
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              {selectedPhotos.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Photos</h3>
                  <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                    {selectedPhotos.map((photo, index) => (
                      <img
                        key={`${photo}-${index}`}
                        src={photo}
                        alt={`${selected.name} photo ${index + 1}`}
                        loading="lazy"
                        className="h-28 w-28 shrink-0 rounded-xl object-cover"
                      />
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="mb-1 text-sm font-semibold">Reviews</h3>
                {selectedVisits.length === 0 ? (
                  <p className="py-3 text-sm text-muted-foreground">No one&apos;s checked in yet.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {selectedVisits.map((visit) => {
                      const person = resolvePerson(visit.userId);
                      const you = isYou(visit.userId) || (person ? isYou(person.id) : false);
                      const name = you
                        ? `${person?.name || "You"} (you)`
                        : person?.name || "Yappas member";
                      const avatar = person ? <UserAvatar user={person} size="sm" /> : null;
                      return (
                        <li key={visit.id} className="flex gap-3 py-3">
                          {person?.firestoreId ? (
                            <Link to="/people/$uid" params={{ uid: person.firestoreId }}>
                              {avatar}
                            </Link>
                          ) : person ? (
                            <Link to="/users/$userSlug" params={{ userSlug: userSlug(person) }}>
                              {avatar}
                            </Link>
                          ) : (
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                              ?
                            </span>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-sm font-semibold">{name}</span>
                              <Stars value={visit.rating} size={12} />
                              <span className="text-[11px] text-muted-foreground">
                                {formatDate(visit.visitDate)}
                              </span>
                            </div>
                            {visit.review ? (
                              <p className="text-sm leading-relaxed text-foreground/85">
                                {visit.review}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </aside>
      )}
    </section>
  );
}
