import { Link } from "@tanstack/react-router";
import { Bookmark, Heart, MapPin, MessageCircle, Send } from "lucide-react";
import { useState, type ReactNode } from "react";

import { PhotoCarousel } from "@/components/photo-carousel";
import { CheckInActions } from "@/components/check-in-actions";
import { Stars } from "@/components/stars";
import { UserAvatar } from "@/components/user-avatar";
import { ASPECTS, priceLabel, timeAgo } from "@/lib/format";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import { useStore } from "@/lib/store";
import type { CheckIn, User } from "@/lib/types";
import { userSlug } from "@/lib/user-slug";
import { cn } from "@/lib/utils";

export function CheckInCard({
  checkIn,
  index = 0,
  hideAspectRatings = false,
  hideDishTags = false,
  enablePhotoViewer = false,
  author,
  readOnly = false,
}: {
  checkIn: CheckIn;
  index?: number;
  hideAspectRatings?: boolean;
  hideDishTags?: boolean;
  enablePhotoViewer?: boolean;
  /** The poster, when they aren't in the app's local data (a real Firestore account). */
  author?: User | undefined;
  /** Hides likes and comments, which aren't saved for Firestore check-ins yet. */
  readOnly?: boolean;
}) {
  const { getUser, getRestaurant, me, authUid, toggleLike, toggleSave, isSaved, addComment } = useStore();
  const user = author ?? getUser(checkIn.userId);
  const restaurant = getRestaurant(checkIn.restaurantId);
  const [showComments, setShowComments] = useState(checkIn.comments.length > 0 && index < 2);
  const [draft, setDraft] = useState("");
  const [pop, setPop] = useState(0);

  if (!user || !restaurant) return null;
  const liked = checkIn.likes.includes(me.id);
  const saved = isSaved(restaurant.id);
  const isMine =
    user.id === me.id ||
    checkIn.userId === me.id ||
    (authUid != null && (checkIn.userId === authUid || user.firestoreId === authUid));

  const like = () => {
    toggleLike(checkIn.id);
    setPop((p) => p + 1);
  };

  return (
    <article
      className="animate-rise overflow-hidden rounded-3xl bg-card shadow-soft"
      style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
    >
      <header className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <AuthorLink user={user} isMine={isMine}>
          <UserAvatar user={user} size="md" />
        </AuthorLink>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm">
            <AuthorLink user={user} isMine={isMine} className="font-semibold hover:underline">
              {isMine ? "You" : user.name}
            </AuthorLink>
            <span className="text-muted-foreground"> checked in at</span>
          </p>
          <Link
            to="/restaurants/$restaurantId"
            params={{ restaurantId: restaurant.id }}
            className="font-display text-lg font-semibold hover:text-primary"
          >
            {restaurant.name}
          </Link>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(checkIn.createdAt)}</span>
        {isMine && (
          <CheckInActions
            checkIn={checkIn}
            restaurantName={restaurant.name}
            className="-mr-1.5"
            aria-label={`Options for check-in at ${restaurant.name}`}
          />
        )}
      </header>

      <PhotoCarousel
        photos={checkIn.photos.map(resolveRestaurantImage)}
        alt={`${restaurant.name} by ${user.name}`}
        className="h-[52dvh] sm:h-[56dvh]"
        enableFullView={enablePhotoViewer}
        onDoubleTap={() => !readOnly && !liked && like()}
      />

      <div className="space-y-4 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">
        <div className="flex items-center gap-1">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={like}
                aria-label={liked ? "Unlike" : "Like"}
                aria-pressed={liked}
                className="-ml-2 flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-muted"
              >
                <Heart
                  key={pop}
                  className={cn(
                    "h-5 w-5",
                    liked ? "animate-heart text-primary" : "text-foreground",
                  )}
                  fill={liked ? "currentColor" : "none"}
                />
                <span className="tabular-nums">{checkIn.likes.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowComments((s) => !s)}
                aria-label="Comments"
                className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-muted"
              >
                <MessageCircle className="h-5 w-5" />
                <span className="tabular-nums">{checkIn.comments.length}</span>
              </button>
            </>
          )}
          <span className="ml-auto" />
          <button
            type="button"
            onClick={() => toggleSave(restaurant.id)}
            aria-label={saved ? "Remove from saved" : "Save restaurant"}
            aria-pressed={saved}
            className={cn(
              "-mr-2 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
              saved ? "bg-accent text-accent-foreground" : "hover:bg-muted",
            )}
          >
            <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Want to go"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Stars value={checkIn.rating} size={16} />
          <span className="font-display text-base font-semibold tabular-nums">
            {checkIn.rating.toFixed(1)}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" />
            {restaurant.neighborhood} · {restaurant.cuisine} · {priceLabel(restaurant.price)}
          </span>
        </div>

        {checkIn.review && (
          <p className="font-display text-[1.05rem] leading-relaxed text-foreground/90">
            “{checkIn.review}”
          </p>
        )}

        {!hideAspectRatings && (
          <div className="rounded-2xl bg-muted/70 p-3">
            <dl className="grid grid-cols-4 gap-3">
              {ASPECTS.map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="flex gap-0.5" aria-label={`${label} ${checkIn.aspects[key]} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={cn(
                          "h-1.5 flex-1 rounded-full",
                          n <= checkIn.aspects[key] ? "bg-sage" : "bg-border",
                        )}
                      />
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {!hideDishTags && checkIn.dishes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {checkIn.dishes.map((d) => (
              <span
                key={d}
                className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground"
              >
                {d}
              </span>
            ))}
          </div>
        )}

        {!readOnly && showComments && (
          <div className="space-y-3 border-t border-border pt-3">
            {checkIn.comments.map((cm) => {
              const author = getUser(cm.userId);
              if (!author) return null;
              return (
                <div key={cm.id} className="flex gap-2.5 text-sm">
                  <UserAvatar user={author} size="xs" className="mt-0.5" />
                  <p>
                    <span className="font-semibold">
                      {author.id === me.id ? "You" : author.name}
                    </span>{" "}
                    <span className="text-foreground/85">{cm.text}</span>
                  </p>
                </div>
              );
            })}
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                addComment(checkIn.id, draft);
                setDraft("");
              }}
            >
              <UserAvatar user={me} size="xs" />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a comment…"
                aria-label="Add a comment"
                className="h-9 flex-1 rounded-full bg-muted px-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
              />
              <button
                type="submit"
                aria-label="Post comment"
                disabled={!draft.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition-opacity disabled:opacity-30"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}

/** Links to the poster's profile: real accounts at /people/$uid, everyone else by slug. */
function AuthorLink({
  user,
  isMine,
  className,
  children,
}: {
  user: User;
  isMine: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (user.firestoreId && !isMine) {
    return (
      <Link to="/people/$uid" params={{ uid: user.firestoreId }} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <Link to="/users/$userSlug" params={{ userSlug: userSlug(user) }} className={className}>
      {children}
    </Link>
  );
}
