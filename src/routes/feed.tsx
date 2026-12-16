import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { CheckInCard } from "@/components/checkin-card";
import { FeedComposer } from "@/components/feed-composer";
import { UserAvatar } from "@/components/user-avatar";
import { isYappasHqCheckInId } from "@/lib/alex-rivera";
import { useUserCheckIns } from "@/lib/check-ins";
import { useMyFollowing } from "@/lib/follows";
import { useStore } from "@/lib/store";
import type { CheckIn } from "@/lib/types";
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
  const { state, me, authUid, isAlexRivera, getUser } = useStore();
  // Own Firestore check-ins (profile diary source) so they stay on the feed after refresh.
  const myFirestoreCheckIns = useUserCheckIns(authUid, me.id);
  const followingUids = useMyFollowing(authUid);

  const items = useMemo(() => {
    const byId = new Map<string, CheckIn>();
    if (authUid) {
      for (const checkIn of state.checkIns) {
        const mine = checkIn.userId === me.id || checkIn.userId === authUid;
        const fromFriend =
          typeof checkIn.userId === "string" &&
          (followingUids.has(checkIn.userId) ||
            (checkIn.userId.startsWith("fs:") && followingUids.has(checkIn.userId.slice(3))));
        if (mine || fromFriend) byId.set(checkIn.id, checkIn);
      }
      for (const checkIn of myFirestoreCheckIns ?? []) {
        // HQ birthday post belongs to Alex only — hide stray copies on other accounts.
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
  }, [authUid, isAlexRivera, state.checkIns, myFirestoreCheckIns, me.id, me.following, followingUids]);

  const storyUsers = Array.from(
    new Set(
      items
        .filter((c) => {
          if (authUid) {
            return (
              followingUids.has(c.userId) ||
              (c.userId.startsWith("fs:") && followingUids.has(c.userId.slice(3)))
            );
          }
          return me.following.includes(c.userId);
        })
        .map((c) => c.userId),
    ),
  ).flatMap((id) => {
    const user = getUser(id);
    return user ? [user] : [];
  });

  return (
    <div>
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
        {items.map((c, i) => (
          <CheckInCard
            key={c.id}
            checkIn={c}
            index={i}
            hideAspectRatings
            hideDishTags
            enablePhotoViewer
          />
        ))}
        {items.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">Nothing here yet.</p>
        )}
      </div>
    </div>
  );
}
