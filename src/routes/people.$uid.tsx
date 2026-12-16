import { createFileRoute, Link } from "@tanstack/react-router";

import { ProfileView } from "@/components/profile-view";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { publicProfileUser, usePublicProfile } from "@/lib/use-public-profile";

export const Route = createFileRoute("/people/$uid")({
  head: () => ({
    meta: [
      { title: "Profile — Yappas" },
      { name: "description", content: "See a Yappas member's profile and top three restaurants." },
      { property: "og:title", content: "Profile — Yappas" },
      { property: "og:type", content: "profile" },
    ],
  }),
  component: PersonProfile,
});

function PersonProfile() {
  const { uid } = Route.useParams();
  const { me, authUid } = useStore();
  const isMe = uid === authUid;
  const { status, profile } = usePublicProfile(isMe ? null : uid);

  // Signed-in "You" stays on /people/$uid so an empty or changing name never breaks the route.
  if (isMe) return <ProfileView user={me} />;
  if (status === "loading")
    return <p className="px-4 py-24 text-center text-muted-foreground">Loading profile…</p>;
  if (!profile) {
    return (
      <div className="px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold">
          {status === "error" ? "Couldn't load this profile" : "Person not found"}
        </h1>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/friends">Back to friends</Link>
        </Button>
      </div>
    );
  }
  return <ProfileView user={publicProfileUser(profile)} />;
}
