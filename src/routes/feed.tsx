import { createFileRoute, Link } from "@tanstack/react-router";

import { CheckInCard } from "@/components/checkin-card";
import { FeedComposer } from "@/components/feed-composer";
import { UserAvatar } from "@/components/user-avatar";
import { useStore } from "@/lib/store";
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
  const { state, me, getUser } = useStore();

  const circle = new Set([me.id, ...me.following]);
  const items = state.checkIns.filter((c) => circle.has(c.userId));

  const storyUsers = Array.from(
    new Set(state.checkIns.filter((c) => me.following.includes(c.userId)).map((c) => c.userId)),
  ).flatMap((id) => {
    const user = getUser(id);
    return user ? [user] : [];
  });

  return (
    <div>
      <div className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-5 sm:px-6 lg:px-0">
        {storyUsers.map((u) => (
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
        ))}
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
