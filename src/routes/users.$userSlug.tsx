import { createFileRoute, Link } from "@tanstack/react-router";

import { ProfileView } from "@/components/profile-view";
import { Button } from "@/components/ui/button";
import { users } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { userSlug } from "@/lib/user-slug";

export const Route = createFileRoute("/users/$userSlug")({
  head: ({ params }) => {
    const user = users.find((person) => userSlug(person) === params.userSlug);
    const title = user ? `${user.name}'s diary — Yappas` : "Person not found — Yappas";
    const description = user ? `Explore ${user.name}'s restaurant diary, photos, reviews and top three restaurants on Yappas.` : "This Yappas profile could not be found.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: UserProfile,
});

function UserProfile() {
  const params = Route.useParams();
  const { state } = useStore();
  const user = state.users.find((person) => userSlug(person) === params.userSlug);
  if (!user) return <div className="px-4 py-24 text-center">
    <h1 className="text-3xl font-semibold">Person not found</h1>
    <Button asChild variant="outline" className="mt-6"><Link to="/friends">Back to friends</Link></Button>
  </div>;
  return <ProfileView user={user} />;
}