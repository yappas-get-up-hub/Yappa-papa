import { createFileRoute, Navigate } from "@tanstack/react-router";

import { userSlug } from "@/lib/user-slug";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your diary — Yappas" },
      { name: "description", content: "Your restaurant diary: every check-in, photo and review in one place." },
      { property: "og:title", content: "Your diary — Yappas" },
      { property: "og:description", content: "Your restaurant diary: every check-in, photo and review in one place." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MyProfile,
});

function MyProfile() {
  const { me } = useStore();
  return <Navigate to="/users/$userSlug" params={{ userSlug: userSlug(me) }} replace />;
}
