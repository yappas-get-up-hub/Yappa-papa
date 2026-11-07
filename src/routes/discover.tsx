import { createFileRoute } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { RestaurantCard } from "@/components/restaurant-card";
import { restaurantStats } from "@/lib/format";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Morsel" },
      { name: "description", content: "Find new restaurants your friends recommend, by cuisine, neighborhood and rating." },
      { property: "og:title", content: "Discover — Morsel" },
      { property: "og:description", content: "Find new restaurants your friends recommend, by cuisine, neighborhood and rating." },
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

  const cuisines = useMemo(
    () => Array.from(new Set(state.restaurants.map((r) => r.cuisine))),
    [state.restaurants],
  );

  const enriched = state.restaurants.map((r) => {
    const s = restaurantStats(state.checkIns, r.id);
    const friendVisits = s.visits.filter((v) => me.following.includes(v.userId));
    const friendAvg = friendVisits.length
      ? friendVisits.reduce((a, v) => a + v.rating, 0) / friendVisits.length
      : 0;
    return { r, s, friendVisits, friendAvg };
  });

  const q = query.trim().toLowerCase();
  const filtering = q.length > 0 || cuisine !== null;
  const results = enriched.filter(
    ({ r }) =>
      (!cuisine || r.cuisine === cuisine) &&
      (!q ||
        [r.name, r.cuisine, r.neighborhood, ...r.tags].some((f) => f.toLowerCase().includes(q))),
  );

  const recommended = enriched
    .filter((x) => x.friendVisits.length > 0 && x.friendAvg >= 4)
    .sort((a, b) => b.friendAvg - a.friendAvg)
    .slice(0, 6);

  const notVisited = enriched.filter(
    (x) => !x.s.visitorIds.includes(me.id) && x.friendVisits.length > 0,
  );

  return (
    <div className="mx-auto max-w-[920px]">
      <PageHeader eyebrow="Discover" title={<>Your next <em className="text-primary">favorite</em> table</>}>
        <p className="max-w-md text-muted-foreground">
          Picked from what your friends actually loved — not ads.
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

      {filtering ? (
        <section className="px-4 pt-4 sm:px-6 lg:px-0">
          <p className="mb-4 text-sm text-muted-foreground">
            {results.length} {results.length === 1 ? "place" : "places"}
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3">
            {results.map(({ r }) => (
              <RestaurantCard key={r.id} restaurant={r} />
            ))}
          </div>
          {results.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">No matches — try another search.</p>
          )}
        </section>
      ) : (
        <div className="space-y-12 pt-4">
          <section>
            <SectionTitle title="Friends recommend" sub="Rated 4★ or higher by people you follow" />
            <div className="no-scrollbar snap-row flex gap-3 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-0">
              {recommended.map(({ r }) => (
                <RestaurantCard key={r.id} restaurant={r} className="w-[68%] shrink-0 sm:w-64" />
              ))}
            </div>
          </section>

          <section className="px-4 sm:px-6 lg:px-0">
            <SectionTitle title="Haven't been yet" sub="Your friends have — you should too" inset={false} />
            <div className="grid gap-3 sm:grid-cols-2">
              {notVisited.map(({ r }) => (
                <RestaurantCard key={r.id} restaurant={r} variant="row" />
              ))}
            </div>
          </section>

          <section className="px-4 sm:px-6 lg:px-0">
            <SectionTitle title="Everything on Morsel" inset={false} />
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3">
              {state.restaurants.map((r) => (
                <RestaurantCard key={r.id} restaurant={r} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SectionTitle({ title, sub, inset = true }: { title: string; sub?: string; inset?: boolean }) {
  return (
    <div className={cn("mb-4", inset && "px-4 sm:px-6 lg:px-0")}>
      <h2 className="text-2xl font-semibold">{title}</h2>
      {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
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
