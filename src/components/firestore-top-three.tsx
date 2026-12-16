import { Link } from "@tanstack/react-router";
import { Check, Pencil, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import {
  reactToTopRestaurant,
  saveTopThree,
  TOP_RESTAURANT_RANKS,
  type Reaction,
  type TopRestaurantEntry,
} from "@/lib/top-restaurants";
import { useTopRestaurants } from "@/lib/use-top-restaurants";

/**
 * Top Three backed by Firestore: the owner picks restaurants from the
 * restaurants collection (saved to topRestaurants), and signed-in visitors
 * like or dislike them (counted in likeCount/dislikeCount, one vote each).
 */
export function FirestoreTopThree({
  profileUserId,
  fallback,
  hideHeading = false,
}: {
  profileUserId: string;
  /** Shown instead when the Top Three can't be read from Firestore (for example, rules deny it). */
  fallback: ReactNode;
  /** When true, omit the visible "Top three" title (e.g. mobile collapsible already shows it). */
  hideHeading?: boolean;
}) {
  const headingId = useId();
  const { authUid, firestoreRestaurants, getRestaurant } = useStore();
  const { entries, status, myVotes } = useTopRestaurants(profileUserId, authUid);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [reacting, setReacting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const isMe = authUid === profileUserId;
  const canReact = Boolean(authUid) && !isMe;
  const options = [...firestoreRestaurants].sort((a, b) => a.name.localeCompare(b.name));

  // Hooks above run unconditionally; from here on it's safe to return early.
  if (status === "error") return fallback;

  const startEditing = () => {
    setDraft(entries.map((entry) => entry.restaurantId));
    setError("");
    setEditing(true);
  };

  const save = async () => {
    if (!authUid) return;
    if (!draft.some(Boolean)) {
      setError("You must pick at least one restaurant to save.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await saveTopThree(authUid, entries, draft, (id) => getRestaurant(id)?.image ?? "");
      setEditing(false);
    } catch (err) {
      console.error("Couldn't save Top Three", err);
      setError("Couldn't save your Top Three. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const react = async (entry: TopRestaurantEntry, reaction: Reaction) => {
    if (!authUid) return;
    setReacting(entry.id);
    setError("");
    try {
      await reactToTopRestaurant(authUid, entry, reaction);
    } catch (err) {
      console.error("Couldn't save reaction", err);
      setError("Couldn't save your reaction. Try again.");
    } finally {
      setReacting(null);
    }
  };

  return (
    <section className={hideHeading ? "mt-0" : "mt-6 lg:mt-0"} aria-labelledby={headingId}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className={hideHeading ? "sr-only" : "font-display text-2xl font-semibold"}
        >
          Top three
        </h2>
        {isMe && !editing && status === "ready" && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit top three"
            title="Edit top three"
            onClick={startEditing}
          >
            <Pencil />
          </Button>
        )}
        {editing && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Cancel editing"
              title="Cancel"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              <X />
            </Button>
            <Button
              size="icon-sm"
              aria-label="Save top three"
              title="Save top three"
              disabled={saving}
              onClick={() => void save()}
            >
              <Check />
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          {TOP_RESTAURANT_RANKS.map((rank, index) => (
            <div key={rank} className="flex items-center gap-3">
              <span className="w-5 shrink-0 font-display text-xl text-muted-foreground">
                {rank}
              </span>
              <Select
                value={draft[index] || "none"}
                onValueChange={(value) => {
                  setError("");
                  setDraft((previous) => {
                    const next = [...previous];
                    next[index] = value === "none" ? "" : value;
                    return next;
                  });
                }}
              >
                <SelectTrigger aria-label={`Restaurant ${rank}`}>
                  <SelectValue placeholder="Choose a restaurant" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No restaurant</SelectItem>
                  {options.map((restaurant) => (
                    <SelectItem
                      key={restaurant.id}
                      value={restaurant.id}
                      disabled={draft.includes(restaurant.id) && draft[index] !== restaurant.id}
                    >
                      {restaurant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          {options.length === 0 && (
            <p className="text-sm text-muted-foreground">No restaurants available yet.</p>
          )}
        </div>
      ) : status === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No favorites chosen yet.</p>
      ) : (
        <ol className="divide-y divide-border">
          {entries.map((entry) => {
            const restaurant = getRestaurant(entry.restaurantId);
            const name = restaurant?.name ?? "Restaurant";
            const image = entry.photo || restaurant?.image;
            const mine = myVotes.get(entry.restaurantId);
            return (
              <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-5 shrink-0 font-display text-2xl text-muted-foreground">
                  {entry.rank}
                </span>
                <Link
                  to="/restaurants/$restaurantSlug"
                  params={{
                    restaurantSlug: restaurant
                      ? restaurantSlug(restaurant)
                      : entry.restaurantId,
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="h-14 w-14 shrink-0 rounded-lg venue-cover" aria-hidden />
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-lg font-semibold leading-tight">{name}</p>
                    {restaurant && (
                      <p className="text-xs text-muted-foreground">
                        {[restaurant.cuisine, restaurant.neighborhood].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </Link>
                <div className="ml-auto flex shrink-0 gap-1">
                  {(["like", "dislike"] as const).map((reaction) => {
                    const total = reaction === "like" ? entry.likeCount : entry.dislikeCount;
                    const Icon = reaction === "like" ? ThumbsUp : ThumbsDown;
                    const label = `${reaction === "like" ? "Like" : "Dislike"} ${name}`;
                    return canReact ? (
                      <Button
                        key={reaction}
                        variant={mine === reaction ? "secondary" : "ghost"}
                        size="sm"
                        className="min-w-14 px-2"
                        aria-label={label}
                        aria-pressed={mine === reaction}
                        title={label}
                        disabled={reacting === entry.id}
                        onClick={() => void react(entry, reaction)}
                      >
                        <Icon />
                        <span className="tabular-nums">{total}</span>
                      </Button>
                    ) : (
                      <span
                        key={reaction}
                        className="inline-flex min-w-12 items-center justify-center gap-1.5 text-xs text-muted-foreground"
                        aria-label={`${total} ${reaction}s for ${name}`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="tabular-nums">{total}</span>
                      </span>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
