import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, Plus, Star } from "lucide-react";
import { useState } from "react";

import { CheckInCard } from "@/components/checkin-card";
import { PageHeader } from "@/components/page-header";
import { UserAvatar } from "@/components/user-avatar";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Feed — Yappas" },
      { name: "description", content: "See where your friends have been eating lately, with photos, ratings and reviews." },
      { property: "og:title", content: "Feed — Yappas" },
      { property: "og:description", content: "See where your friends have been eating lately, with photos, ratings and reviews." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FeedPage,
});

type Filter = "following" | "everyone" | "top";

function FeedPage() {
  const { state, me, getUser } = useStore();
  const [filter, setFilter] = useState<Filter>("following");

  const circle = new Set([me.id, ...me.following]);
  let items = state.checkIns;
  if (filter === "following") items = items.filter((c) => circle.has(c.userId));
  if (filter === "top") items = items.filter((c) => c.rating >= 4.5);

  const storyUsers = Array.from(
    new Set(state.checkIns.filter((c) => me.following.includes(c.userId)).map((c) => c.userId)),
  )
    .map((id) => getUser(id)!)
    .filter(Boolean);

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <PageHeader eyebrow="Your table" title={<>Where everyone's <em className="text-primary">eating</em></>} />
        <Link
          to="/check-in"
          search={{ restaurant: undefined }}
          className="mt-1 hidden shrink-0 items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lift transition-transform active:scale-95 lg:inline-flex"
        >
          <Plus className="h-5 w-5" />
          Check in
        </Link>
      </div>

      {/* Friends row */}
      <div className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-5 sm:px-6 lg:px-0">
        <Link
          to="/check-in"
          search={{ restaurant: undefined }}
          className="flex w-16 shrink-0 flex-col items-center gap-1.5"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-primary/50 bg-accent text-accent-foreground">
            <Camera className="h-6 w-6" />
          </span>
          <span className="w-full truncate text-center text-xs font-medium">Check in</span>
        </Link>
        {storyUsers.map((u) => (
          <Link
            key={u.id}
            to="/u/$userId"
            params={{ userId: u.id }}
            className="flex w-16 shrink-0 flex-col items-center gap-1.5"
          >
            <span className="story-ring rounded-full p-[2.5px]">
              <span className="block rounded-full bg-background p-[2px]">
                <UserAvatar user={u} size="lg" className="h-14 w-14" />
              </span>
            </span>
            <span className="w-full truncate text-center text-xs font-medium">
              {u.name.split(" ")[0]}
            </span>
          </Link>
        ))}
      </div>

      {/* Filter */}
      <div className="sticky top-14 z-20 bg-background/90 px-4 py-2 backdrop-blur-md sm:px-6 lg:top-0 lg:px-0">
        <div className="inline-flex rounded-full bg-muted p-1" role="tablist" aria-label="Feed filter">
          {(
            [
              ["following", "Friends"],
              ["everyone", "Everyone"],
              ["top", "Top rated"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                "flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                filter === key ? "bg-muted text-foreground shadow-soft" : "text-muted-foreground",
              )}
            >
              {key === "top" && <Star className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />}
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6 px-3 pt-3 sm:px-6 lg:px-0">
        {items.map((c, i) => (
          <CheckInCard key={c.id} checkIn={c} index={i} />
        ))}
        {items.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">Nothing here yet.</p>
        )}
      </div>
    </div>
  );
}
