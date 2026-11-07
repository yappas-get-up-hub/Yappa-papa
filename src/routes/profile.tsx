import { createFileRoute } from "@tanstack/react-router";

import { ProfileView } from "@/components/profile-view";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your diary — Morsel" },
      { name: "description", content: "Your restaurant diary: every check-in, photo and review in one place." },
      { property: "og:title", content: "Your diary — Morsel" },
      { property: "og:description", content: "Your restaurant diary: every check-in, photo and review in one place." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MyProfile,
});

function MyProfile() {
  const { me } = useStore();
  return <ProfileView user={me} />;
}
