import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bookmark, MapPin, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { PhotoViewer } from "@/components/photo-viewer";
import { CheckInActions } from "@/components/check-in-actions";
import { RestaurantYappaRating } from "@/components/restaurant-yappa-rating";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { isAlexRiveraProfile, isYappasHqCheckInId } from "@/lib/alex-rivera";
import { useRestaurantCheckIns } from "@/lib/check-ins";
import { formatDate, priceLabel, restaurantStats } from "@/lib/format";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import { useStore } from "@/lib/store";
import type { CheckIn, User } from "@/lib/types";
import { userSlug } from "@/lib/user-slug";
import { YAPPAS_HQ_RESTAURANT_ID } from "@/lib/yappas-hq";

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
  const { state, me, authUid, isAlexRivera, getRestaurant, getUser, isSaved, toggleSave } = useStore();
  const r = getRestaurant(restaurantId);
  // Discover's side panel reads Firestore; this page used to only see local reducer check-ins.
  const firestoreVisits = useRestaurantCheckIns(authUid ? restaurantId : null);

  const visits = useMemo(() => {
    const byId = new Map<string, CheckIn>();
    for (const checkIn of firestoreVisits ?? []) byId.set(checkIn.id, checkIn);
    for (const checkIn of state.checkIns) {
      if (checkIn.restaurantId !== restaurantId) continue;
      if (byId.has(checkIn.id)) continue;
      byId.set(checkIn.id, checkIn);
    }
    let list = [...byId.values()].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
    // HQ birthday post is Alex's only — hide auto-created copies from other accounts.
    if (restaurantId === YAPPAS_HQ_RESTAURANT_ID) {
      list = list.filter((checkIn) => {
        if (!isYappasHqCheckInId(checkIn.id)) return false;
        if (isAlexRivera && (checkIn.userId === authUid || checkIn.userId === me.id)) return true;
        const author = getUser(checkIn.userId);
        return Boolean(author && isAlexRiveraProfile(author));
      });
    }
    return list;
  }, [
    firestoreVisits,
    state.checkIns,
    restaurantId,
    isAlexRivera,
    authUid,
    me.id,
    getUser,
  ]);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  // Hero is the Mapbox restaurant cover only — check-in photos stay in the gallery below.
  const cover = r?.image ? resolveRestaurantImage(r.image) : "";
  const photos = useMemo(() => {
    if (!r) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const visitPhotos = visits.flatMap((v) => v.photos.map(resolveRestaurantImage));
    for (const src of [cover, ...visitPhotos]) {
      if (!src || seen.has(src)) continue;
      seen.add(src);
      list.push(src);
    }
    return list;
  }, [r, cover, visits]);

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

  const stats = restaurantStats(visits, r.id);
  const resolveVisitor = (userId: string): User | undefined => {
    if (userId === me.id || (authUid != null && userId === authUid)) return me;
    return getUser(userId);
  };
  const visitors = stats.visitorIds.map(resolveVisitor).filter(Boolean) as User[];
  const friendVisitors = visitors.filter((u) => me.following.includes(u.id) || u.id === me.id);
  const saved = isSaved(r.id);

  const openPhoto = (index: number) => {
    if (photos.length === 0) return;
    setViewerIndex(index);
    setViewerOpen(true);
  };

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden venue-cover sm:mx-6 sm:rounded-3xl lg:mx-0 lg:aspect-[16/9]">
        {cover ? (
          <button
            type="button"
            onClick={() => openPhoto(0)}
            aria-label={`View photos of ${r.name}`}
            className="absolute inset-0 block h-full w-full"
          >
            <img src={cover} alt={r.name} width={1024} height={1024} className="h-full w-full object-cover" />
          </button>
        ) : (
          <div className="absolute inset-0 venue-cover" aria-hidden />
        )}
        <div className="photo-fade pointer-events-none absolute inset-0" />
        <button
          type="button"
          onClick={() => router.history.back()}
          aria-label="Go back"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 backdrop-blur"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-paper sm:p-7">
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

        {r.blurb ? (
          <section aria-label="About">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              About
            </h2>
            <p className="mt-2 font-display text-xl leading-relaxed text-foreground/90">{r.blurb}</p>
          </section>
        ) : null}
        {r.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {r.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
              >
                {t}
              </span>
            ))}
          </div>
        ) : null}

        {/* Desktop: Yappa rating lives in the right rail. Mobile keeps it inline. */}
        {stats.visits.length > 0 && (
          <RestaurantYappaRating
            className="xl:hidden"
            avg={stats.avg}
            visits={stats.visits.length}
            aspects={stats.aspects}
          />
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

        {photos.length > 1 && (
          <section>
            <h2 className="mb-3 text-2xl font-semibold">Photos</h2>
            <div className="no-scrollbar snap-row -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {photos.map((p, i) => (
                <button
                  key={p + i}
                  type="button"
                  onClick={() => openPhoto(i)}
                  aria-label={`View ${r.name} photo ${i + 1} of ${photos.length}`}
                  className="h-44 w-44 shrink-0 overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <img
                    src={p}
                    alt={`${r.name} photo ${i + 1}`}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="h-full w-full object-cover transition-transform hover:scale-[1.03]"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {photos.length > 0 && (
          <PhotoViewer
            photos={photos}
            alt={r.name}
            index={viewerIndex}
            onIndexChange={setViewerIndex}
            open={viewerOpen}
            onOpenChange={setViewerOpen}
          />
        )}

        <section>
          <h2 className="mb-1 text-2xl font-semibold">Reviews</h2>
          {stats.visits.length === 0 && (
            <p className="py-6 text-muted-foreground">No one's checked in yet. Be the first.</p>
          )}
          <ul className="divide-y divide-border">
            {stats.visits.map((v) => {
              const isMine =
                v.userId === me.id || (authUid != null && v.userId === authUid);
              const u = resolveVisitor(v.userId);
              if (!u && !isMine) return null;
              const author = u ?? me;
              return (
                <li key={v.id} className="flex gap-3 py-5">
                  <Link to="/users/$userSlug" params={{ userSlug: userSlug(author) }}>
                    <UserAvatar user={author} size="md" />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold">{isMine ? "You" : author.name}</span>
                      <Stars value={v.rating} size={13} />
                      <span className="text-xs text-muted-foreground">{formatDate(v.visitDate)}</span>
                      {isMine && (
                        <CheckInActions
                          checkIn={v}
                          restaurantName={r.name}
                          className="ml-auto"
                          aria-label="Options for your check-in"
                        />
                      )}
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
