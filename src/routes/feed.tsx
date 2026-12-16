import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { CheckInCard } from "@/components/checkin-card";
import { FeedComposer } from "@/components/feed-composer";
import { UserAvatar } from "@/components/user-avatar";
import { isYappasHqCheckInId } from "@/lib/alex-rivera";
import { useCheckInsForUsers, useUserCheckIns } from "@/lib/check-ins";
import { useMyFollowing } from "@/lib/follows";
import { useStore } from "@/lib/store";
import { loadRestaurantsByIds } from "@/lib/top-restaurants";
import type { CheckIn, User } from "@/lib/types";
import { publicProfileUser, usePublicProfilesByIds } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";

export const Route = createFileRoute("/feed")({
  head: () => ({
    meta: [
      { title: "Feed — Yappas" },
      {
        name: "description",
        content: "See where your friends have been eating lately, with photos, ratings and reviews.",
      },
      { property: "og:title", content: "Feed — Yappas" },
      {
        property: "og:description",
        content: "See where your friends have been eating lately, with photos, ratings and reviews.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FeedPage,
});

function FeedPage() {
  const { state, me, authUid, isAlexRivera, getUser, getRestaurant, registerFirestoreRestaurant } =
    useStore();
  // Own Firestore check-ins (profile diary source) so they stay on the feed after refresh.
  const myFirestoreCheckIns = useUserCheckIns(authUid, me.id);
  const followingUids = useMyFollowing(authUid);
  const followingList = useMemo(
    () => (followingUids ? [...followingUids].sort() : []),
    [followingUids],
  );
  const followingCheckIns = useCheckInsForUsers(authUid && followingUids ? followingList : []);

  const feedLoading = Boolean(
    authUid &&
      (followingUids === null ||
        myFirestoreCheckIns === null ||
        (followingList.length > 0 && followingCheckIns === null)),
  );

  const items = useMemo(() => {
    const byId = new Map<string, CheckIn>();
    if (authUid) {
      for (const checkIn of state.checkIns) {
        const mine = checkIn.userId === me.id || checkIn.userId === authUid;
        const fromFriend =
          typeof checkIn.userId === "string" &&
          followingUids != null &&
          (followingUids.has(checkIn.userId) ||
            (checkIn.userId.startsWith("fs:") && followingUids.has(checkIn.userId.slice(3))));
        if (mine || fromFriend) byId.set(checkIn.id, checkIn);
      }
      for (const checkIn of myFirestoreCheckIns ?? []) {
        // HQ birthday post belongs to Alex only — hide stray copies on other accounts.
        if (!isAlexRivera && isYappasHqCheckInId(checkIn.id)) continue;
        byId.set(checkIn.id, checkIn);
      }
      for (const checkIn of followingCheckIns ?? []) {
        if (!isAlexRivera && isYappasHqCheckInId(checkIn.id)) continue;
        byId.set(checkIn.id, checkIn);
      }
    } else {
      for (const checkIn of state.checkIns) {
        if (checkIn.userId === me.id || me.following.includes(checkIn.userId)) {
          byId.set(checkIn.id, checkIn);
        }
      }
    }
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    authUid,
    isAlexRivera,
    state.checkIns,
    myFirestoreCheckIns,
    followingCheckIns,
    me.id,
    me.following,
    followingUids,
  ]);

  // Fetch restaurants referenced by feed posts that aren't in the local catalog yet.
  const [unresolvedRestaurantIds, setUnresolvedRestaurantIds] = useState<Set<string>>(
    () => new Set(),
  );
  const missingRestaurantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const checkIn of items) {
      if (
        !getRestaurant(checkIn.restaurantId) &&
        !unresolvedRestaurantIds.has(checkIn.restaurantId)
      ) {
        ids.add(checkIn.restaurantId);
      }
    }
    return [...ids].sort();
  }, [items, getRestaurant, unresolvedRestaurantIds]);
  const missingKey = missingRestaurantIds.join(",");

  useEffect(() => {
    if (!authUid || !missingKey) return;
    let cancelled = false;
    const ids = missingKey.split(",");
    loadRestaurantsByIds(ids)
      .then((restaurants) => {
        if (cancelled) return;
        const found = new Set(restaurants.map((r) => r.id));
        for (const restaurant of restaurants) registerFirestoreRestaurant(restaurant);
        const missing = ids.filter((id) => !found.has(id));
        if (missing.length > 0) {
          setUnresolvedRestaurantIds((prev) => {
            const next = new Set(prev);
            for (const id of missing) next.add(id);
            return next;
          });
        }
      })
      .catch((error: unknown) => {
        console.error("Couldn't load feed restaurants", error);
        if (cancelled) return;
        setUnresolvedRestaurantIds((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.add(id);
          return next;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [authUid, missingKey, registerFirestoreRestaurant]);

  const authorUids = useMemo(() => {
    const ids = new Set<string>();
    for (const checkIn of items) {
      if (checkIn.userId === me.id || (authUid != null && checkIn.userId === authUid)) continue;
      if (getUser(checkIn.userId)) continue;
      ids.add(checkIn.userId.startsWith("fs:") ? checkIn.userId.slice(3) : checkIn.userId);
    }
    return [...ids].sort();
  }, [items, me.id, authUid, getUser]);
  const publicProfiles = usePublicProfilesByIds(authorUids);
  const authorsByUid = useMemo(() => {
    const map = new Map<string, User>();
    for (const profile of publicProfiles ?? []) {
      map.set(profile.uid, publicProfileUser(profile));
    }
    return map;
  }, [publicProfiles]);

  const resolveAuthor = (userId: string): User | undefined => {
    if (userId === me.id || (authUid != null && userId === authUid)) return me;
    const fromStore = getUser(userId);
    if (fromStore) return fromStore;
    const uid = userId.startsWith("fs:") ? userId.slice(3) : userId;
    return (
      authorsByUid.get(uid) ??
      publicProfileUser({ uid, name: "", handle: "", bio: "", photoURL: "" })
    );
  };

  const storyUsers = Array.from(
    new Set(
      items
        .filter((c) => {
          if (authUid) {
            return (
              followingUids != null &&
              (followingUids.has(c.userId) ||
                (c.userId.startsWith("fs:") && followingUids.has(c.userId.slice(3))))
            );
          }
          return me.following.includes(c.userId);
        })
        .map((c) => c.userId),
    ),
  ).flatMap((id) => {
    const user = resolveAuthor(id);
    return user ? [user] : [];
  });

  const visibleItems = items.filter((c) => Boolean(getRestaurant(c.restaurantId)));
  const waitingOnRestaurants =
    !feedLoading &&
    items.length > 0 &&
    visibleItems.length === 0 &&
    missingRestaurantIds.length > 0;

  return (
    <div>
      {/* Soft fade from the top of the floating nav down to the screen edge */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background/70 to-transparent lg:hidden"
        style={{
          height:
            "calc(3.5rem + max(1.25rem, calc(0.5rem + env(safe-area-inset-bottom))))",
        }}
      />
      <div className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-5 sm:px-6 lg:px-0">
        {storyUsers.map((u) =>
          u.firestoreId ? (
            <Link
              key={u.id}
              to="/people/$uid"
              params={{ uid: u.firestoreId }}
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
          ) : (
            <Link
              key={u.id}
              to="/users/$userSlug"
              params={{ userSlug: userSlug(u) }}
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
          ),
        )}
      </div>

      <div className="space-y-6 px-3 pt-3 sm:px-6 lg:px-0">
        <FeedComposer />
        {feedLoading || waitingOnRestaurants ? (
          <p role="status" className="py-16 text-center text-muted-foreground">
            Loading check-ins…
          </p>
        ) : (
          <>
            {visibleItems.map((c, i) => {
              const author = resolveAuthor(c.userId);
              return (
                <CheckInCard
                  key={c.id}
                  checkIn={c}
                  index={i}
                  author={author}
                  hideAspectRatings
                  hideDishTags
                  enablePhotoViewer
                />
              );
            })}
            {visibleItems.length === 0 && (
              <p className="py-16 text-center text-muted-foreground">Nothing here yet.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
