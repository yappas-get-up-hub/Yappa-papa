import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { RestaurantCard } from "@/components/restaurant-card";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/saved")({
  head: () => ({
    meta: [
      { title: "Want to go — Morsel" },
      { name: "description", content: "Your saved list of restaurants to try next." },
      { property: "og:title", content: "Want to go — Morsel" },
      { property: "og:description", content: "Your saved list of restaurants to try next." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SavedPage,
});

function SavedPage() {
  const { state, getRestaurant, getUser, me } = useStore();
  const saved = state.saved.map((id) => getRestaurant(id)!).filter(Boolean);

  return (
    <div className="mx-auto max-w-[620px]">
      <PageHeader eyebrow="Saved" title={<>Want to <em className="text-primary">go</em></>}>
        <p className="text-muted-foreground">
          {saved.length} {saved.length === 1 ? "place" : "places"} on your list. Checking in moves them off.
        </p>
      </PageHeader>

      <div className="space-y-4 px-4 sm:px-6 lg:px-0">
        {saved.map((r) => {
          const friendReview = state.checkIns.find(
            (c) => c.restaurantId === r.id && me.following.includes(c.userId) && c.review,
          );
          const author = friendReview && getUser(friendReview.userId);
          return (
            <div key={r.id} className="space-y-2">
              <RestaurantCard restaurant={r} variant="row" />
              {friendReview && author && (
                <p className="px-3 text-sm italic text-muted-foreground">
                  <span className="font-semibold not-italic text-foreground">{author.name.split(" ")[0]}:</span>{" "}
                  “{friendReview.review.length > 110 ? friendReview.review.slice(0, 110) + "…" : friendReview.review}”
                </p>
              )}
            </div>
          );
        })}

        {saved.length === 0 && (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-paper px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Bookmark className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-semibold">Nothing saved yet</h2>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Tap “Want to go” on any friend's check-in to start your list.
            </p>
            <Button asChild className="mt-6">
              <Link to="/discover">Find somewhere</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
