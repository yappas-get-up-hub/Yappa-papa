import { createFileRoute } from "@tanstack/react-router";

import { FriendsList } from "@/components/friends-list";
import { useStore } from "@/lib/store";
import { PUBLIC_USER_PREFIX, publicProfileUser, usePublicProfile } from "@/lib/use-public-profile";

export const Route = createFileRoute("/friends")({
  // `of` is the store id of the person whose friends to show (a sample id, or "fs:<uid>" for a
  // real account); without it the page shows your own friends.
  validateSearch: (search: Record<string, unknown>): { of?: string | undefined } => ({
    of: typeof search["of"] === "string" && search["of"] ? search["of"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Friends — Yappas" },
      { name: "description", content: "See the people who follow each other on Yappas." },
      { property: "og:title", content: "Friends — Yappas" },
      { property: "og:description", content: "See the people who follow each other on Yappas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FriendsPage,
});

function FriendsPage() {
  const { of } = Route.useSearch();
  const { me, authUid, getUser } = useStore();
  if (of?.startsWith(PUBLIC_USER_PREFIX)) {
    const uid = of.slice(PUBLIC_USER_PREFIX.length);
    return uid === authUid ? <FriendsList subject={me} /> : <RealPersonFriends uid={uid} />;
  }
  const subject = of ? getUser(of) : me;
  return subject ? <FriendsList subject={subject} /> : <NotFound />;
}

function RealPersonFriends({ uid }: { uid: string }) {
  const { status, profile } = usePublicProfile(uid);
  if (status === "loading")
    return <p className="px-4 py-24 text-center text-muted-foreground">Loading…</p>;
  return profile ? <FriendsList subject={publicProfileUser(profile)} /> : <NotFound />;
}

function NotFound() {
  return (
    <div className="px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Person not found</h1>
    </div>
  );
}
