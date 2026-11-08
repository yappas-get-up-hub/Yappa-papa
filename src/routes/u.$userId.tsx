import { createFileRoute, Link, Navigate } from "@tanstack/react-router";

import { userSlug } from "@/lib/user-slug";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/u/$userId")({
  head: () => ({
    meta: [
      { title: "Friend's diary — Yappas" },
      { name: "description", content: "Browse a friend's restaurant history, photos and reviews on Yappas." },
      { property: "og:title", content: "Friend's diary — Yappas" },
      { property: "og:description", content: "Browse a friend's restaurant history, photos and reviews on Yappas." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UserProfile,
});

function UserProfile() {
  const { userId } = Route.useParams();
  const { getUser } = useStore();
  const user = getUser(userId);
  if (!user) {
    return (
      <div className="px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold">Person not found</h1>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/friends">Back to friends</Link>
        </Button>
      </div>
    );
  }
  return <Navigate to="/users/$userSlug" params={{ userSlug: userSlug(user) }} replace />;
}
