import { Link, useRouter } from "@tanstack/react-router";
import { BookOpen, ChevronDown, Grid3x3, MapPin, MessageSquareQuote, Pencil, Users } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import { CheckInCard } from "@/components/checkin-card";
import { FollowersStat } from "@/components/followers-dialog";
import { PhotoViewer } from "@/components/photo-viewer";
import { ProfileFavorites } from "@/components/profile-favorites";
import { CheckInActions } from "@/components/check-in-actions";
import { GlassBackButton, PushPageHeader } from "@/components/push-page-header";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { isAlexRiveraProfile, isYappasHqCheckInId } from "@/lib/alex-rivera";
import { useCheckInCount } from "@/lib/check-in-count";
import { useUserCheckIns } from "@/lib/check-ins";
import { average, formatDate } from "@/lib/format";
import { followUser, unfollowUser, useFollows } from "@/lib/follows";
import { restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import type { CheckIn, User } from "@/lib/types";
import { YAPPAS_HQ_RESTAURANT_ID } from "@/lib/yappas-hq";
import { cn } from "@/lib/utils";

type Tab = "diary" | "photos" | "reviews";

export function ProfileView({ user }: { user: User }) {
  const router = useRouter();
  const { state, me, authUid, isAlexRivera, isFollowing, toggleFollow } = useStore();
  const [tab, setTab] = useState<Tab>("reviews");
  const [topThreeOpen, setTopThreeOpen] = useState(false);
  // Mobile avatar matches the name + handle + stats column height (stops at stats bottom).
  const headerMetaRef = useRef<HTMLDivElement>(null);
  const [avatarPx, setAvatarPx] = useState<number>();
  const isMe = user.id === me.id;
  const checkIns = state.checkIns.filter((c) => c.userId === user.id);
  const places = new Set(checkIns.map((c) => c.restaurantId));
  const followers = state.users.filter((u) => u.following.includes(user.id)).length;

  // Real (Firestore) people are followed through the follows collection; sample people stay
  // in the local store. Never on your own page.
  // The profile's Firebase uid: yours when signed in, or a real person's.
  const profileUid = isMe ? authUid : (user.firestoreId ?? null);
  const firestoreUid = !isMe && profileUid !== authUid ? profileUid : null;
  const follows = useFollows(profileUid, authUid);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const following = firestoreUid ? follows.isFollowing : isFollowing(user.id);
  const canFollow = firestoreUid
    ? Boolean(authUid)
    : !isMe && state.users.some((u) => u.id === user.id);
  const followerCount = profileUid ? follows.followerCount : followers;
  // Real accounts (and yours when signed in): count of their documents in Firestore checkIns.
  const firestoreCheckIns = useCheckInCount(profileUid);
  // Diary, Photos and Reviews: Firestore check-ins for real accounts; on your own page, merged with
  // the ones in the app (a check-in you just posted is in both, under the same id). Newest first.
  const firestoreDiary = useUserCheckIns(profileUid, user.id);
  const diaryLoading = Boolean(profileUid) && firestoreDiary === null;
  // Yappas HQ birthday post is Alex Rivera's only — hide it on every other profile (incl. when viewing them).
  const profileOwnsHq = (isMe && isAlexRivera) || isAlexRiveraProfile(user);
  const visibleFirestoreDiary = firestoreDiary
    ? profileOwnsHq
      ? firestoreDiary
      : firestoreDiary.filter(
          (c) => !isYappasHqCheckInId(c.id) && c.restaurantId !== YAPPAS_HQ_RESTAURANT_ID,
        )
    : firestoreDiary;
  const profileCheckIns = !profileUid
    ? checkIns.filter(
        (c) =>
          profileOwnsHq ||
          (!isYappasHqCheckInId(c.id) && c.restaurantId !== YAPPAS_HQ_RESTAURANT_ID),
      )
    : [
        ...(visibleFirestoreDiary ?? []),
        ...(isMe
          ? checkIns.filter(
              (c) =>
                !visibleFirestoreDiary?.some((f) => f.id === c.id) &&
                (profileOwnsHq ||
                  (!isYappasHqCheckInId(c.id) && c.restaurantId !== YAPPAS_HQ_RESTAURANT_ID)),
            )
          : []),
      ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  // Places: distinct restaurantIds among their Firestore check-ins (repeat visits count once).
  const placeCount = profileUid
    ? visibleFirestoreDiary
      ? new Set(visibleFirestoreDiary.map((c) => c.restaurantId).filter(Boolean)).size
      : "—"
    : new Set(profileCheckIns.map((c) => c.restaurantId)).size;
  // Avg ★: mean overall rating of their Firestore check-ins ("—" while loading or with none).
  const ratedCheckIns = profileUid ? visibleFirestoreDiary : profileCheckIns;
  const avgRating =
    ratedCheckIns && ratedCheckIns.length
      ? average(ratedCheckIns.map((c) => c.rating)).toFixed(1)
      : "—";
  // Prefer filtered diary length so a stray HQ post doesn't inflate Check-ins on other profiles.
  const checkInCountDisplay = profileUid
    ? visibleFirestoreDiary
      ? visibleFirestoreDiary.length
      : (firestoreCheckIns ?? "—")
    : profileCheckIns.length;
  // Likes and comments live only in the app's local data, so cards for other check-ins are read-only.
  const localIds = new Set(state.checkIns.map((c) => c.id));
  const onFollowClick = async () => {
    if (!firestoreUid || !authUid) return toggleFollow(user.id);
    setFollowBusy(true);
    setFollowError("");
    try {
      if (following) await unfollowUser(authUid, firestoreUid);
      else await followUser(authUid, firestoreUid);
    } catch (error) {
      console.error("Couldn't update follow", error);
      setFollowError(following ? "Couldn't unfollow. Try again." : "Couldn't follow. Try again.");
    } finally {
      setFollowBusy(false);
    }
  };

  useLayoutEffect(() => {
    const el = headerMetaRef.current;
    if (!el) return;
    const sync = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        setAvatarPx(undefined);
        return;
      }
      setAvatarPx(Math.round(el.getBoundingClientRect().height));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    window.addEventListener("resize", sync);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [
    user.name,
    user.handle,
    checkInCountDisplay,
    placeCount,
    avgRating,
    followerCount,
  ]);

  return (
    <div>
      {/* Soft fade above the floating tab bar — only on your own profile (push pages hide the nav). */}
      {isMe && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background/70 to-transparent lg:hidden"
          style={{
            height:
              "calc(3.5rem + max(1.25rem, calc(0.5rem + env(safe-area-inset-bottom))))",
          }}
        />
      )}
      {!isMe && (
        <PushPageHeader
          title=""
          back={
            <GlassBackButton
              aria-label="Go back"
              onClick={() => router.history.back()}
            />
          }
        />
      )}
      <section className={cn("px-4 sm:px-6 lg:px-0 lg:pt-0", isMe ? "pt-6" : "pt-2 lg:pt-0")}>
        <div className="flex items-start gap-4 lg:gap-5">
          <div
            className="shrink-0 lg:!h-24 lg:!w-24"
            style={{
              width: avatarPx ?? 80,
              height: avatarPx ?? 80,
            }}
          >
            <UserAvatar
              user={user}
              size="xl"
              className="h-full w-full text-2xl sm:text-3xl"
            />
          </div>
          <div ref={headerMetaRef} className="min-w-0 flex-1 lg:pt-1">
            <div className="flex items-start gap-1">
              <h1 className="min-w-0 flex-1 text-3xl font-semibold leading-tight sm:text-4xl">
                {user.name}
              </h1>
              <div className="flex shrink-0 items-center gap-0.5 lg:hidden">
                {isMe && (
                  <>
                    <Button asChild variant="ghost" size="icon-sm" aria-label="Personal details">
                      <Link to="/profile">
                        <Pencil />
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" size="icon-sm" aria-label="My Dining Circle">
                      <Link to="/circle">
                        <Users />
                      </Link>
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={topThreeOpen ? "Hide top three" : "Show top three"}
                  aria-expanded={topThreeOpen}
                  onClick={() => setTopThreeOpen((open) => !open)}
                >
                  <ChevronDown
                    className={cn(
                      "transition-transform",
                      topThreeOpen && "rotate-180",
                    )}
                  />
                </Button>
              </div>
            </div>
            {user.handle && <p className="text-sm text-muted-foreground">@{user.handle}</p>}
            {/* Mobile: stats sit flush under the handle */}
            <dl className="mt-1.5 grid grid-cols-4 gap-x-1 text-left lg:hidden">
              <Stat label="Check-ins" value={checkInCountDisplay} compact />
              <Stat label="Places" value={placeCount} compact />
              <Stat label="Avg ★" value={avgRating} compact />
              <FollowersStat
                user={user}
                count={followerCount}
                firestoreUid={profileUid}
                followerIds={follows.followerIds}
                compact
              />
            </dl>
            {/* Desktop keeps city in the header; mobile shows it in the top-three dropdown */}
            {user.city && (
              <p className="mt-1 hidden items-center gap-1 text-xs text-muted-foreground lg:flex">
                <MapPin className="h-3 w-3" /> {user.city}
              </p>
            )}
          </div>
        </div>

        {user.bio && (
          <p className="mt-3 font-display text-base italic leading-snug text-foreground/85 sm:mt-4 sm:text-lg">
            {user.bio}
          </p>
        )}
        {topThreeOpen && (
          <div className="mt-4 space-y-3 lg:hidden">
            {user.city && (
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" /> {user.city}
              </p>
            )}
            <ProfileFavorites user={user} hideHeading />
          </div>
        )}

        {canFollow && (
          <div className="mt-5 flex gap-2">
            <Button
              variant={following ? "outline" : "ink"}
              className="flex-1"
              onClick={() => void onFollowClick()}
              disabled={followBusy || (Boolean(firestoreUid) && follows.status === "loading")}
              aria-pressed={following}
            >
              {following ? "Following" : "Follow"}
            </Button>
          </div>
        )}
        {followError && <p role="alert" className="mt-2 text-sm text-destructive">{followError}</p>}

        {/* Desktop: full stats card below the intro */}
        <dl className="mt-6 hidden grid-cols-4 divide-x divide-border rounded-2xl bg-paper py-4 text-center shadow-soft lg:grid">
          <Stat label="Check-ins" value={checkInCountDisplay} />
          <Stat label="Places" value={placeCount} />
          <Stat label="Avg ★" value={avgRating} />
          <FollowersStat
            user={user}
            count={followerCount}
            firestoreUid={profileUid}
            followerIds={follows.followerIds}
          />
        </dl>

      </section>

      <div
        className="sticky top-0 z-20 mt-3 flex border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:mt-8 lg:px-0"
        role="tablist"
      >
        {(
          [
            ["reviews", "Reviews", MessageSquareQuote],
            ["photos", "Photos", Grid3x3],
            ["diary", "Diary", BookOpen],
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
        {diaryLoading ? (
          <p className="px-4 py-16 text-center text-muted-foreground">Loading check-ins…</p>
        ) : profileCheckIns.length === 0 && (
          <p className="px-4 py-16 text-center text-muted-foreground">No check-ins yet.</p>
        )}
        {tab === "diary" && <Diary checkIns={profileCheckIns} canRemove={isMe} />}
        {tab === "photos" && <PhotoGrid checkIns={profileCheckIns} />}
        {tab === "reviews" && (
          <div className="space-y-6 px-3 sm:px-6 lg:px-0">
            {profileCheckIns.map((c, i) => (
              <CheckInCard
                key={c.id}
                checkIn={c}
                index={i}
                author={user}
                readOnly={!localIds.has(c.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  compact = false,
}: {
  label: string;
  value: string | number;
  compact?: boolean;
}) {
  return (
    <div>
      <dd
        className={
          compact
            ? "font-display text-base font-semibold leading-none tabular-nums"
            : "font-display text-2xl font-semibold tabular-nums"
        }
      >
        {value}
      </dd>
      <dt
        className={
          compact
            ? "mt-0.5 text-[0.55rem] font-semibold uppercase tracking-wide text-muted-foreground"
            : "text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground"
        }
      >
        {label}
      </dt>
    </div>
  );
}

function Diary({ checkIns, canRemove }: { checkIns: CheckIn[]; canRemove: boolean }) {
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
                <li key={c.id} className="flex items-center gap-2">
                  <Link
                    to="/restaurants/$restaurantSlug"
                    params={{ restaurantSlug: restaurantSlug(r) }}
                    className="group flex min-w-0 flex-1 items-center gap-4 py-3"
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
                  {canRemove && (
                    <CheckInActions
                      checkIn={c}
                      restaurantName={r.name}
                      aria-label={`Options for check-in at ${r.name}`}
                    />
                  )}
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
  const photos = checkIns.flatMap((c) =>
    c.photos.map((src) => ({ src, restaurantId: c.restaurantId })),
  );
  const urls = photos.map((photo) => photo.src);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  return (
    <>
      <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5 sm:px-6 lg:px-0">
        {photos.map((photo, index) => {
          const restaurant = getRestaurant(photo.restaurantId);
          return (
            <button
              key={`${photo.restaurantId}-${index}`}
              type="button"
              className="group relative aspect-square overflow-hidden bg-muted sm:rounded-xl"
              aria-label={
                restaurant ? `View photo from ${restaurant.name}` : `View photo ${index + 1}`
              }
              onClick={() => {
                setViewerIndex(index);
                setViewerOpen(true);
              }}
            >
              <img
                src={photo.src}
                alt=""
                loading="lazy"
                width={1024}
                height={1024}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </button>
          );
        })}
      </div>
      <PhotoViewer
        photos={urls}
        alt="Check-in photos"
        index={viewerIndex}
        onIndexChange={setViewerIndex}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
      />
    </>
  );
}
