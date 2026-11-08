import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronRight, Grid3x3, MapPin, MessageSquareQuote, Users } from "lucide-react";
import { useState } from "react";

import { CheckInCard } from "@/components/checkin-card";
import { ProfileFavorites } from "@/components/profile-favorites";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { average, formatDate } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { CheckIn, User } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = "diary" | "photos" | "reviews";

export function ProfileView({ user }: { user: User }) {
  const { state, me, getRestaurant, isFollowing, toggleFollow } = useStore();
  const [tab, setTab] = useState<Tab>("diary");
  const isMe = user.id === me.id;
  const checkIns = state.checkIns.filter((c) => c.userId === user.id);
  const places = new Set(checkIns.map((c) => c.restaurantId));
  const followers = state.users.filter((u) => u.following.includes(user.id)).length;
  const avg = average(checkIns.map((c) => c.rating));

  const cuisineCounts = new Map<string, number>();
  checkIns.forEach((c) => {
    const r = getRestaurant(c.restaurantId);
    if (r) cuisineCounts.set(r.cuisine, (cuisineCounts.get(r.cuisine) ?? 0) + 1);
  });
  const topCuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const maxCuisine = topCuisines[0]?.[1] ?? 1;

  const following = isFollowing(user.id);

  return (
    <div>
      <section className="px-4 pt-6 sm:px-6 lg:px-0 lg:pt-0">
        <div className="flex items-start gap-5">
          <UserAvatar user={user} size="xl" className="h-20 w-20 text-2xl sm:h-24 sm:w-24 sm:text-3xl" />
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{user.name}</h1>
            <p className="text-sm text-muted-foreground">@{user.handle}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {user.city}
            </p>
          </div>
        </div>
        <p className="mt-4 font-display text-lg italic leading-snug text-foreground/85">{user.bio}</p>
        <div className="lg:hidden">
          <ProfileFavorites user={user} />
        </div>

        <div className="mt-5 flex gap-2">
          {isMe ? (
            <>
              <Button asChild variant="default" className="flex-1">
                <Link to="/check-in" search={{ restaurant: undefined }}>New check-in</Link>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <Link to="/saved">Want to go · {state.saved.length}</Link>
              </Button>
            </>
          ) : (
            <Button
              variant={following ? "outline" : "ink"}
              className="flex-1"
              onClick={() => toggleFollow(user.id)}
              aria-pressed={following}
            >
              {following ? "Following" : "Follow"}
            </Button>
          )}
        </div>

        {isMe && (
          <Button asChild variant="ghost" className="mt-4 h-12 w-full justify-start rounded-lg border-b border-border px-0">
            <Link to="/friends">
              <Users className="text-primary" />
              <span className="flex-1 text-left">Friends · {me.following.length}</span>
              <ChevronRight />
            </Link>
          </Button>
        )}

        <dl className="mt-6 grid grid-cols-4 divide-x divide-border rounded-2xl bg-paper py-4 text-center shadow-soft">
          <Stat label="Check-ins" value={checkIns.length} />
          <Stat label="Places" value={places.size} />
          <Stat label="Avg ★" value={checkIns.length ? avg.toFixed(1) : "—"} />
          <Stat label="Followers" value={followers} />
        </dl>

        {topCuisines.length > 0 && (
          <div className="mt-6">
            <p className="eyebrow mb-3">Taste profile</p>
            <div className="space-y-2">
              {topCuisines.map(([c, n]) => (
                <div key={c} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 truncate font-medium">{c}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-sage"
                      style={{ width: `${(n / maxCuisine) * 100}%` }}
                    />
                  </span>
                  <span className="w-6 text-right tabular-nums text-muted-foreground">{n}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div
        className="sticky top-14 z-20 mt-8 flex border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:top-0 lg:px-0"
        role="tablist"
      >
        {(
          [
            ["diary", "Diary", BookOpen],
            ["photos", "Photos", Grid3x3],
            ["reviews", "Reviews", MessageSquareQuote],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px flex flex-1 items-center justify-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors",
              tab === key ? "border-foreground text-foreground" : "border-transparent text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      <div className="pt-4">
        {checkIns.length === 0 && (
          <p className="px-4 py-16 text-center text-muted-foreground">No check-ins yet.</p>
        )}
        {tab === "diary" && <Diary checkIns={checkIns} />}
        {tab === "photos" && <PhotoGrid checkIns={checkIns} />}
        {tab === "reviews" && (
          <div className="space-y-6 px-3 sm:px-6 lg:px-0">
            {checkIns.map((c, i) => (
              <CheckInCard key={c.id} checkIn={c} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
      <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
    </div>
  );
}

function Diary({ checkIns }: { checkIns: CheckIn[] }) {
  const { getRestaurant } = useStore();
  const groups = new Map<string, CheckIn[]>();
  [...checkIns]
    .sort((a, b) => b.visitDate.localeCompare(a.visitDate))
    .forEach((c) => {
      const key = formatDate(c.visitDate, { month: "long", year: "numeric", day: undefined });
      groups.set(key, [...(groups.get(key) ?? []), c]);
    });

  return (
    <div className="space-y-8 px-4 sm:px-6 lg:px-0">
      {[...groups.entries()].map(([month, items]) => (
        <section key={month}>
          <h3 className="eyebrow mb-2">{month}</h3>
          <ul className="divide-y divide-border">
            {items.map((c) => {
              const r = getRestaurant(c.restaurantId);
              if (!r) return null;
              return (
                <li key={c.id}>
                  <Link
                    to="/restaurants/$restaurantId"
                    params={{ restaurantId: r.id }}
                    className="group flex items-center gap-4 py-3"
                  >
                    <span className="w-8 text-center font-display text-2xl font-semibold tabular-nums text-muted-foreground">
                      {formatDate(c.visitDate, { day: "numeric", month: undefined })}
                    </span>
                    <img
                      src={c.photos[0] ?? r.image}
                      alt=""
                      loading="lazy"
                      width={1024}
                      height={1024}
                      className="h-14 w-14 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-semibold leading-tight group-hover:text-primary">
                        {r.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.cuisine} · {r.neighborhood}
                      </p>
                    </div>
                    <Stars value={c.rating} size={13} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PhotoGrid({ checkIns }: { checkIns: CheckIn[] }) {
  const { getRestaurant } = useStore();
  const photos = checkIns.flatMap((c) => c.photos.map((p, i) => ({ p, c, i })));
  return (
    <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5 sm:px-6 lg:px-0">
      {photos.map(({ p, c, i }) => {
        const r = getRestaurant(c.restaurantId);
        return (
          <Link
            key={c.id + i}
            to="/restaurants/$restaurantId"
            params={{ restaurantId: c.restaurantId }}
            className="group relative aspect-square overflow-hidden bg-muted sm:rounded-xl"
          >
            <img
              src={p}
              alt={r ? `At ${r.name}` : ""}
              loading="lazy"
              width={1024}
              height={1024}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
        );
      })}
    </div>
  );
}
