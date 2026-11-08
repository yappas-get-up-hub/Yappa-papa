import { Link } from "@tanstack/react-router";
import { Bookmark, Heart, MapPin, MessageCircle, Send } from "lucide-react";
import { useState } from "react";

import { PhotoCarousel } from "@/components/photo-carousel";
import { Stars } from "@/components/stars";
import { UserAvatar } from "@/components/user-avatar";
import { ASPECTS, priceLabel, timeAgo } from "@/lib/format";
import { useStore } from "@/lib/store";
import { userSlug } from "@/lib/user-slug";
import type { CheckIn } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CheckInCard({ checkIn, index = 0, potatoRating = false, hideDishTags = false, enablePhotoViewer = false }: { checkIn: CheckIn; index?: number; potatoRating?: boolean; hideDishTags?: boolean; enablePhotoViewer?: boolean }) {
  const { getUser, getRestaurant, me, toggleLike, toggleSave, isSaved, addComment } = useStore();
  const user = getUser(checkIn.userId);
  const restaurant = getRestaurant(checkIn.restaurantId);
  const [showComments, setShowComments] = useState(checkIn.comments.length > 0 && index < 2);
  const [draft, setDraft] = useState("");
  const [pop, setPop] = useState(0);

  if (!user || !restaurant) return null;
  const liked = checkIn.likes.includes(me.id);
  const saved = isSaved(restaurant.id);
  const isMine = user.id === me.id;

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
        <Link to="/users/$userSlug" params={{ userSlug: userSlug(user) }}>
          <UserAvatar user={user} size="md" />
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm">
            <Link
              to="/users/$userSlug"
              params={{ userSlug: userSlug(user) }}
              className="font-semibold hover:underline"
            >
              {isMine ? "You" : user.name}
            </Link>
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
      </header>

      <PhotoCarousel
        photos={checkIn.photos}
        alt={`${restaurant.name} by ${user.name}`}
        className="h-[52dvh] sm:h-[56dvh]"
        enableFullView={enablePhotoViewer}
        onDoubleTap={() => !liked && like()}
      />

      <div className="space-y-4 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={like}
            aria-label={liked ? "Unlike" : "Like"}
            aria-pressed={liked}
            className="-ml-2 flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-muted"
          >
            <Heart
              key={pop}
              className={cn("h-5 w-5", liked ? "animate-heart text-primary" : "text-foreground")}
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

        <div className="rounded-2xl bg-muted/70 p-3">
          {potatoRating && <h3 className="mb-3 text-sm font-semibold">Papa rating</h3>}
        <dl className={cn("grid gap-3", potatoRating ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-4")}>
          {ASPECTS.map(({ key, label }) => (
            <div key={key} className="space-y-1.5">
              <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
              </dt>
              <dd className="flex gap-0.5" aria-label={`${label} ${checkIn.aspects[key]} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  potatoRating ? <span key={n} className="relative inline-block h-5 w-5 shrink-0 text-base leading-5" aria-hidden="true">
                    <span className="absolute inset-0 opacity-25 grayscale">🥔</span>
                    <span className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap" style={{ width: `${Math.max(0, Math.min(1, checkIn.aspects[key] - (n - 1))) * 100}%` }}>🥔</span>
                  </span> : <span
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

        {showComments && (
          <div className="space-y-3 border-t border-border pt-3">
            {checkIn.comments.map((cm) => {
              const author = getUser(cm.userId);
              if (!author) return null;
              return (
                <div key={cm.id} className="flex gap-2.5 text-sm">
                  <UserAvatar user={author} size="xs" className="mt-0.5" />
                  <p>
                    <span className="font-semibold">{author.id === me.id ? "You" : author.name}</span>{" "}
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
