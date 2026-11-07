import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Focus, Search, X } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { restaurantStats } from "@/lib/format";
import { useStore } from "@/lib/store";

const DiscoverMap = lazy(() => import("@/components/discover-map"));

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Morsel" },
      { name: "description", content: "Explore every restaurant check-in on Morsel’s full Mapbox map." },
      { property: "og:title", content: "Discover — Morsel" },
      { property: "og:description", content: "Explore every restaurant check-in on Morsel’s full Mapbox map." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { state, me } = useStore();
  const [query, setQuery] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const enriched = useMemo(() => state.restaurants.map((r) => {
    const stats = restaurantStats(state.checkIns, r.id);
    return { ...r, avg: stats.avg, visits: stats.visits.length,
      friends: new Set(stats.visits.filter((v) => me.following.includes(v.userId)).map((v) => v.userId)).size };
  }).filter((r) => r.visits > 0), [state.restaurants, state.checkIns, me.following]);
  const cuisines = useMemo(() => Array.from(new Set(enriched.map((r) => r.cuisine))), [enriched]);
  const places = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((r) => (!cuisine || r.cuisine === cuisine) &&
      (!q || [r.name, r.cuisine, r.neighborhood, ...r.tags].some((s) => s.toLowerCase().includes(q))));
  }, [enriched, query, cuisine]);
  const selected = places.find((place) => place.id === selectedId);
  const loading = <div className="absolute inset-0 flex items-center justify-center bg-muted text-sm text-muted-foreground">Loading the map…</div>;

  return (
    <section className="discover-map-page relative isolate overflow-hidden" aria-label="Discover check-ins">
      <ClientOnly fallback={loading}>
        <Suspense fallback={loading}>
          <DiscoverMap places={places} selectedId={selected?.id ?? null} onSelect={setSelectedId} resetKey={resetKey} />
        </Suspense>
      </ClientOnly>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4 sm:p-6">
        <div className="pointer-events-auto max-w-lg">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h1 className="rounded-lg bg-paper/95 px-3 py-1.5 text-2xl font-semibold shadow-soft">Discover</h1>
            <Button variant="outline" size="icon" title="Show all matching check-ins" aria-label="Show all matching check-ins" onClick={() => { setSelectedId(null); setResetKey((value) => value + 1); }}><Focus /></Button>
          </div>
          <label className="flex h-12 items-center gap-3 rounded-full border border-border bg-paper px-4 shadow-soft focus-within:ring-2 focus-within:ring-ring">
            <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setSelectedId(null); }} placeholder="Restaurants, cuisines, neighborhoods" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" aria-label="Search restaurants" />
            {query && <Button variant="ghost" size="icon-sm" onClick={() => setQuery("")} aria-label="Clear search"><X /></Button>}
          </label>
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
            <Button size="sm" variant={cuisine === null ? "ink" : "outline"} aria-pressed={cuisine === null} onClick={() => { setCuisine(null); setSelectedId(null); }}>All</Button>
            {cuisines.map((item) => <Button key={item} size="sm" className="shrink-0" variant={cuisine === item ? "ink" : "outline"} aria-pressed={cuisine === item} onClick={() => { setCuisine(cuisine === item ? null : item); setSelectedId(null); }}>{item}</Button>)}
          </div>
          <p role="status" className="mt-2 inline-block rounded-lg bg-paper/95 px-3 py-1.5 text-xs text-muted-foreground shadow-soft">
            {places.length === 0 ? "No matches — try another search." : `${places.length} places · ${places.reduce((total, place) => total + place.visits, 0)} check-ins`}
          </p>
        </div>
      </div>

      {selected && (
        <article className="absolute bottom-12 left-4 right-4 z-10 overflow-hidden rounded-lg border border-border bg-paper shadow-lift sm:bottom-8 sm:left-6 sm:right-auto sm:w-96">
          <div className="flex">
            <img src={selected.image} alt={selected.name} className="w-28 shrink-0 object-cover sm:w-32" />
            <div className="min-w-0 flex-1 p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xl font-semibold leading-tight">{selected.name}</h2>
                <Button variant="ghost" size="icon-sm" className="-mr-2 -mt-2 shrink-0" aria-label="Close restaurant" onClick={() => setSelectedId(null)}><X /></Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{selected.cuisine} · {selected.neighborhood}</p>
              <p className="mt-2 text-sm font-semibold text-primary">★ {selected.avg.toFixed(1)} · {selected.visits} check-ins</p>
              {selected.friends > 0 && <p className="mt-1 text-xs text-muted-foreground">{selected.friends} {selected.friends === 1 ? "friend has" : "friends have"} been here</p>}
              <Button asChild variant="link" className="mt-2 h-auto p-0 text-xs"><Link to="/restaurants/$restaurantId" params={{ restaurantId: selected.id }}>View restaurant <ArrowUpRight /></Link></Button>
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
