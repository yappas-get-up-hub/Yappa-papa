import { Link } from "@tanstack/react-router";
import { Bookmark, Star } from "lucide-react";

import { AvatarStack } from "@/components/user-avatar";
import { priceLabel, restaurantStats } from "@/lib/format";
import { restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import type { Restaurant, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RestaurantCard({
  restaurant,
  variant = "tall",
  className,
}: {
  restaurant: Restaurant;
  variant?: "tall" | "row";
  className?: string;
}) {
  const { state, getUser, isSaved, toggleSave, me } = useStore();
  const stats = restaurantStats(state.checkIns, restaurant.id);
  const friends = stats.visitorIds
    .filter((id) => me.following.includes(id))
    .map((id) => getUser(id))
    .filter(Boolean) as User[];
  const saved = isSaved(restaurant.id);

  const saveButton = (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSave(restaurant.id);
      }}
      aria-label={saved ? `Remove ${restaurant.name} from saved` : `Save ${restaurant.name}`}
      aria-pressed={saved}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full backdrop-blur transition-colors",
        saved ? "bg-primary text-primary-foreground" : "bg-paper/85 text-foreground hover:bg-paper",
      )}
    >
      <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
    </button>
  );

  if (variant === "row") {
    return (
      <Link
        to="/restaurants/$restaurantSlug"
        params={{ restaurantSlug: restaurantSlug(restaurant) }}
        className={cn(
          "group flex items-center gap-3.5 rounded-2xl bg-card p-2.5 pr-3 shadow-soft transition-shadow hover:shadow-lift",
          className,
        )}
      >
        {restaurant.image ? (
          <img
            src={restaurant.image}
            alt={restaurant.name}
            loading="lazy"
            width={1024}
            height={1024}
            className="h-20 w-20 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <span className="h-20 w-20 shrink-0 rounded-xl venue-cover" aria-hidden />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-display text-lg font-semibold leading-tight group-hover:text-primary">
            {restaurant.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {restaurant.cuisine} · {restaurant.neighborhood} · {priceLabel(restaurant.price)}
          </p>
          <div className="flex items-center gap-2">
            {stats.visits.length > 0 && (
              <span className="flex items-center gap-1 text-xs font-semibold">
                <Star className="h-3 w-3 text-star" fill="currentColor" strokeWidth={0} />
                {stats.avg.toFixed(1)}
              </span>
            )}
            {friends.length > 0 && <AvatarStack users={friends} max={3} />}
          </div>
        </div>
        {saveButton}
      </Link>
    );
  }

  return (
    <Link
      to="/restaurants/$restaurantSlug"
      params={{ restaurantSlug: restaurantSlug(restaurant) }}
      className={cn("group block", className)}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl venue-cover shadow-soft">
        {restaurant.image ? (
          <img
            src={restaurant.image}
            alt={restaurant.name}
            loading="lazy"
            width={1024}
            height={1024}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : null}
        <div className="photo-fade absolute inset-0" />
        <div className="absolute right-3 top-3">{saveButton}</div>
        {stats.visits.length > 0 && (
          <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-paper/90 px-2.5 py-1 text-xs font-bold backdrop-blur">
            <Star className="h-3 w-3 text-star" fill="currentColor" strokeWidth={0} />
            {stats.avg.toFixed(1)}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 space-y-1 p-4 text-paper">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] opacity-85">
            {restaurant.cuisine} · {priceLabel(restaurant.price)}
          </p>
          <p className="font-display text-2xl font-semibold leading-tight">{restaurant.name}</p>
          <p className="text-xs opacity-85">{restaurant.neighborhood}</p>
        </div>
      </div>
      {friends.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2 px-1">
          <AvatarStack users={friends} max={3} />
          <p className="truncate text-xs text-muted-foreground">
            {friends.length === 1
              ? `${friends[0]!.name.split(" ")[0]} has been`
              : `${friends[0]!.name.split(" ")[0]} + ${friends.length - 1} friend${friends.length > 2 ? "s" : ""}`}
          </p>
        </div>
      )}
    </Link>
  );
}
