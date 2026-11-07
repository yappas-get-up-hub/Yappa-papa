import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import { MapPin, Search, X } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { RestaurantCard } from "@/components/restaurant-card";
import { restaurantStats } from "@/lib/format";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const DiscoverMap = lazy(() => import("@/components/discover-map"));

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Morsel" },
      { name: "description", content: "Explore every check-in on the map and find restaurants your friends recommend." },
      { property: "og:title", content: "Discover — Morsel" },
      { property: "og:description", content: "Explore every check-in on the map and find restaurants your friends recommend." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { state, me } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const cuisines = useMemo(
    () => Array.from(new Set(state.restaurants.map((r) => r.cuisine))),
    [state.restaurants],
  );

  const enriched = state.restaurants.map((r) => {
    const s = restaurantStats(state.checkIns, r.id);
    const friendVisits = s.visits.filter((v) => me.following.includes(v.userId));
    return { r, s, friendVisits };
  });

  const q = query.trim().toLowerCase();
  const results = enriched.filter(
    ({ r }) =>
      (!cuisine || r.cuisine === cuisine) &&
      (!q ||
        [r.name, r.cuisine, r.neighborhood, ...r.tags].some((f) => f.toLowerCase().includes(q))),
  );

  const places = results.map(({ r, s, friendVisits }) => ({
    id: r.id,
    name: r.name,
    cuisine: r.cuisine,
    neighborhood: r.neighborhood,
    image: r.image,
    lat: r.lat,
    lng: r.lng,
    avg: s.avg,
    visits: s.visits.length,
    friends: friendVisits.length,
  }));

  const selected = selectedId ? enriched.find((x) => x.r.id === selectedId) : null;

  return (
    <div className="mx-auto max-w-[920px]">
      <PageHeader eyebrow="Discover" title={<>The <em className="text-primary">map</em> of every meal</>}>
        <p className="max-w-md text-muted-foreground">
          Every pin is a place someone's been — tap one to see who went and what they thought.
        </p>
      </PageHeader>

      <div className="sticky top-14 z-20 space-y-3 bg-background/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:top-0 lg:px-0">
        <label className="flex h-12 items-center gap-3 rounded-full border border-border bg-paper px-4 shadow-soft focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-5 w-5 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants, cuisines, neighborhoods"
            className="h-full flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground"
            aria-label="Search restaurants"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Chip active={cuisine === null} onClick={() => setCuisine(null)}>
            All
          </Chip>
          {cuisines.map((c) => (
            <Chip key={c} active={cuisine === c} onClick={() => setCuisine(cuisine === c ? null : c)}>
              {c}
            </Chip>
          ))}
        </div>
      </div>

      <section className="px-4 pt-2 sm:px-6 lg:px-0">
        <div className="overflow-hidden rounded-3xl border border-border shadow-soft">
          <ClientOnly
            fallback={
              <div className="flex h-[340px] items-center justify-center bg-muted text-sm text-muted-foreground sm:h-[440px]">
                <MapPin className="mr-2 h-4 w-4" /> Loading the map…
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="flex h-[340px] items-center justify-center bg-muted text-sm text-muted-foreground sm:h-[440px]">
                  <MapPin className="mr-2 h-4 w-4" /> Loading the map…
                </div>
              }
            >
              <DiscoverMap
                places={places}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onOpen={(id) => navigate({ to: "/restaurants/$restaurantId", params: { restaurantId: id } })}
              />
            </Suspense>
          </ClientOnly>
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          {places.length} {places.length === 1 ? "place" : "places"} on the map
        </p>
      </section>

      {selected && (
        <section className="px-4 pt-6 sm:px-6 lg:px-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Pinned right now</h2>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
          <div className="mt-3 max-w-sm">
            <RestaurantCard restaurant={selected.r} />
          </div>
        </section>
      )}

      <section className="px-4 pb-4 pt-8 sm:px-6 lg:px-0">
        <h2 className="text-xl font-semibold">All check-in spots</h2>
        <p className="text-sm text-muted-foreground">Tap a card — or its pin on the map.</p>
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3">
          {results.map(({ r }) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className="text-left"
              aria-label={`Show ${r.name} on the map`}
            >
              <RestaurantCard restaurant={r} className={cn(selectedId === r.id && "ring-2 ring-primary")} />
            </button>
          ))}
        </div>
        {results.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">No matches — try another search.</p>
        )}
      </section>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-ink bg-ink text-ink-foreground"
          : "border-border bg-paper text-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
