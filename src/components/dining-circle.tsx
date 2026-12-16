import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { GlassBackLink, PushPageHeader } from "@/components/push-page-header";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { followUser, unfollowUser, useMyFollowing } from "@/lib/follows";
import { timeAgo } from "@/lib/format";
import { matchesPersonQuery } from "@/lib/people-search";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import {
  publicProfileUser,
  usePublicProfiles,
  usePublicProfilesByIds,
} from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";

/** The My Dining Circle tab: who you follow, plus search across everyone on Yappas. */
export function DiningCircle() {
  const { state, me, authUid } = useStore();
  const [q, setQ] = useState("");
  const searching = Boolean(q.trim());

  // Signed-in: real follows from Firestore. Sample/local: reducer list (no seeded follows).
  const myFollowingIds = useMyFollowing(authUid);
  const followingReady = myFollowingIds ?? new Set<string>();
  // usePublicProfilesByIds returns null while loading — don't call .map on it.
  const followingProfiles = usePublicProfilesByIds(
    authUid && myFollowingIds ? [...myFollowingIds].sort() : [],
  );
  const firestoreFollowing = (followingProfiles ?? [])
    .map(publicProfileUser)
    .filter((u) => matchesPersonQuery(u, q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const sampleFollowing = state.users.filter(
    (u) => me.following.includes(u.id) && matchesPersonQuery(u, q),
  );
  const following = authUid ? firestoreFollowing : sampleFollowing;

  // Search hits everyone on Yappas (except you) by full name or handle.
  const searchResults = usePublicProfiles(Boolean(authUid) && searching)
    .filter((p) => p.uid !== authUid)
    .map(publicProfileUser)
    .filter((u) => matchesPersonQuery(u, q))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sampleSearch = searching
    ? state.users
        .filter((u) => u.id !== me.id && matchesPersonQuery(u, q))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const results = searching
    ? authUid
      ? searchResults
      : sampleSearch
    : following;

  const back = authUid ? (
    <GlassBackLink to="/people/$uid" params={{ uid: authUid }} aria-label="Back to You" />
  ) : (
    <GlassBackLink
      to="/users/$userSlug"
      params={{ userSlug: userSlug(me) }}
      aria-label="Back to You"
    />
  );

  return (
    <div>
      <PushPageHeader title="My Dining Circle" back={back} />
      <div className="hidden lg:block">
        <PageHeader
          eyebrow="My Dining Circle"
          title={
            <>
              Your dining <em className="text-primary">circle</em>
            </>
          }
        />
      </div>

      <div className="px-4 sm:px-6 lg:px-0">
        <label className="flex h-11 items-center gap-3 rounded-full border border-border bg-paper px-4 focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or @handle"
            aria-label="Search people by name or handle"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>

        <h2 className="mb-3 mt-8 text-xl font-semibold">
          {searching ? `Results · ${results.length}` : `Following · ${results.length}`}
        </h2>
        <ul className="space-y-3">
          {results.map((u) =>
            authUid && u.firestoreId ? (
              <FirestorePersonRow
                key={u.id}
                user={u}
                viewerUid={authUid}
                following={followingReady.has(u.firestoreId)}
              />
            ) : (
              <FriendRow key={u.id} user={u} />
            ),
          )}
        </ul>

        {results.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">
            {searching
              ? "No one found."
              : "Not following anyone yet. Search to find people on Yappas."}
          </p>
        )}
      </div>
    </div>
  );
}

function FriendRow({ user }: { user: User }) {
  const { state, getRestaurant, isFollowing, toggleFollow } = useStore();
  const theirs = state.checkIns.filter((c) => c.userId === user.id);
  const last = theirs[0];
  const lastPlace = last && getRestaurant(last.restaurantId);
  const following = isFollowing(user.id);

  return (
    <li className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
      <Link
        to="/users/$userSlug"
        params={{ userSlug: userSlug(user) }}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <UserAvatar user={user} size="lg" />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            @{user.handle} · {theirs.length} check-ins
          </p>
          {last && lastPlace && (
            <p className="mt-1 flex items-center gap-1.5 truncate text-xs">
              <Stars value={last.rating} size={10} />
              <span className="truncate font-medium">{lastPlace.name}</span>
              <span className="text-muted-foreground">· {timeAgo(last.createdAt)}</span>
            </p>
          )}
        </div>
      </Link>
      <Button
        size="sm"
        variant={following ? "outline" : "ink"}
        onClick={() => toggleFollow(user.id)}
        aria-pressed={following}
      >
        {following ? "Following" : "Follow"}
      </Button>
    </li>
  );
}

function FirestorePersonRow({
  user,
  viewerUid,
  following,
}: {
  user: User;
  viewerUid: string;
  following: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const uid = user.firestoreId;
  if (!uid) return null;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
      <Link
        to="/people/$uid"
        params={{ uid }}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <UserAvatar user={user} size="lg" />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold">{user.name}</p>
          {user.handle && <p className="truncate text-xs text-muted-foreground">@{user.handle}</p>}
        </div>
      </Link>
      <Button
        size="sm"
        variant={following ? "outline" : "ink"}
        disabled={busy}
        aria-pressed={following}
        onClick={() => {
          setBusy(true);
          void (following ? unfollowUser(viewerUid, uid) : followUser(viewerUid, uid)).finally(
            () => setBusy(false),
          );
        }}
      >
        {following ? "Following" : "Follow"}
      </Button>
    </li>
  );
}
