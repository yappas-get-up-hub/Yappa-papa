import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bookmark, MapPin, Plus } from "lucide-react";

import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { ASPECTS, formatDate, priceLabel, restaurantStats } from "@/lib/format";
import { useStore } from "@/lib/store";
import { userSlug } from "@/lib/user-slug";
import type { User } from "@/lib/types";

export const Route = createFileRoute("/restaurants/$restaurantId")({
  head: () => ({
    meta: [
      { title: "Restaurant — Yappas" },
      { name: "description", content: "Photos, ratings and reviews from friends who've eaten here." },
      { property: "og:title", content: "Restaurant — Yappas" },
      { property: "og:description", content: "Photos, ratings and reviews from friends who've eaten here." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RestaurantPage,
});

function RestaurantPage() {
  const { restaurantId } = Route.useParams();
  const router = useRouter();
  const { state, me, getRestaurant, getUser, isSaved, toggleSave } = useStore();
  const r = getRestaurant(restaurantId);

  if (!r) {
    return (
      <div className="px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold">Restaurant not found</h1>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/discover">Back to discover</Link>
        </Button>
      </div>
    );
  }

  const stats = restaurantStats(state.checkIns, r.id);
  const visitors = stats.visitorIds.map((id) => getUser(id)!).filter(Boolean) as User[];
  const friendVisitors = visitors.filter((u) => me.following.includes(u.id) || u.id === me.id);
  const photos = stats.visits.flatMap((v) => v.photos);
  const saved = isSaved(r.id);

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden sm:mx-6 sm:rounded-3xl lg:mx-0 lg:aspect-[16/9]">
        <img src={r.image} alt={r.name} width={1024} height={1024} className="h-full w-full object-cover" />
        <div className="photo-fade absolute inset-0" />
        <button
          type="button"
          onClick={() => router.history.back()}
          aria-label="Go back"
          className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 backdrop-blur"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="absolute inset-x-0 bottom-0 p-5 text-paper sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-90">
            {r.cuisine} · {priceLabel(r.price)}
          </p>
          <h1 className="mt-1 text-4xl font-semibold leading-none sm:text-5xl">{r.name}</h1>
          <p className="mt-2 flex items-center gap-1 text-sm opacity-90">
            <MapPin className="h-3.5 w-3.5" /> {r.neighborhood}, {r.city}
          </p>
        </div>
      </div>

      <div className="space-y-8 px-4 pt-6 sm:px-6 lg:px-0">
        <div className="flex gap-2">
          <Button asChild size="lg" className="flex-1">
            <Link to="/check-in" search={{ restaurant: r.id }}>
              <Plus className="h-5 w-5" /> Check in here
            </Link>
          </Button>
          <Button
            size="lg"
            variant={saved ? "secondary" : "outline"}
            onClick={() => toggleSave(r.id)}
            aria-pressed={saved}
          >
            <Bookmark className="h-5 w-5" fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Want to go"}
          </Button>
        </div>

        <p className="font-display text-xl leading-relaxed">{r.blurb}</p>
        <div className="flex flex-wrap gap-1.5">
          {r.tags.map((t) => (
            <span key={t} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              {t}
            </span>
          ))}
        </div>

        {stats.visits.length > 0 && (
          <section className="grid gap-4 rounded-3xl bg-paper p-5 shadow-soft sm:grid-cols-[auto_1fr] sm:gap-8 sm:p-6">
            <div className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-1">
              <span className="font-display text-6xl font-semibold leading-none tabular-nums">
                {stats.avg.toFixed(1)}
              </span>
              <div>
                <Stars value={stats.avg} size={16} />
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.visits.length} check-in{stats.visits.length > 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <div className="min-w-0">
            <h2 className="mb-3 text-sm font-semibold">Papa rating</h2>
            <dl className="space-y-2.5">
              {ASPECTS.map(({ key, label }) => (
                <div key={key} className="flex items-center gap-3 text-sm">
                  <dt className="w-24 shrink-0 font-medium">{label}</dt>
                  <dd className="flex flex-1 gap-0.5" aria-label={`${label} ${stats.aspects[key].toFixed(1)} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className="relative inline-block h-5 w-5 shrink-0 text-base leading-5" aria-hidden="true">
                        <span className="absolute inset-0 opacity-25 grayscale">🥔</span>
                        <span className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap" style={{ width: `${Math.max(0, Math.min(1, stats.aspects[key] - (n - 1))) * 100}%` }}>🥔</span>
                      </span>
                    ))}
                  </dd>
                  <span className="w-8 text-right tabular-nums text-muted-foreground">
                    {stats.aspects[key].toFixed(1)}
                  </span>
                </div>
              ))}
            </dl>
            </div>
          </section>
        )}

        {friendVisitors.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl font-semibold">Friends who've been</h2>
            <div className="flex flex-wrap gap-3">
              {friendVisitors.map((u) => (
                <Link
                  key={u.id}
                  to="/users/$userSlug"
                  params={{ userSlug: userSlug(u) }}
                  className="flex items-center gap-2 rounded-full bg-card py-1 pl-1 pr-3.5 shadow-soft"
                >
                  <UserAvatar user={u} size="sm" />
                  <span className="text-sm font-semibold">{u.id === me.id ? "You" : u.name.split(" ")[0]}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {photos.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl font-semibold">Photos</h2>
            <div className="no-scrollbar snap-row -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {photos.map((p, i) => (
                <img
                  key={p + i}
                  src={p}
                  alt={`${r.name} photo ${i + 1}`}
                  loading="lazy"
                  width={1024}
                  height={1024}
                  className="h-44 w-44 shrink-0 rounded-2xl object-cover"
                />
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-1 text-2xl font-semibold">Reviews</h2>
          {stats.visits.length === 0 && (
            <p className="py-6 text-muted-foreground">No one's checked in yet. Be the first.</p>
          )}
          <ul className="divide-y divide-border">
            {stats.visits.map((v) => {
              const u = getUser(v.userId);
              if (!u) return null;
              return (
                <li key={v.id} className="flex gap-3 py-5">
                  <Link to="/users/$userSlug" params={{ userSlug: userSlug(u) }}>
                    <UserAvatar user={u} size="md" />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold">{u.id === me.id ? "You" : u.name}</span>
                      <Stars value={v.rating} size={13} />
                      <span className="text-xs text-muted-foreground">{formatDate(v.visitDate)}</span>
                    </div>
                    {v.review && <p className="leading-relaxed text-foreground/85">{v.review}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
