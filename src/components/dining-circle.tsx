import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { timeAgo } from "@/lib/format";
import { useStore } from "@/lib/store";
import { publicProfileUser, usePublicProfiles } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";
import type { User } from "@/lib/types";

/** The My Dining Circle tab: search the people you follow and everyone on Yappas. */
export function DiningCircle() {
  const { state, me, authUid } = useStore();
  const [q, setQ] = useState("");
  const match = (u: User) =>
    !q.trim() || `${u.name} ${u.handle}`.toLowerCase().includes(q.trim().toLowerCase());

  const following = state.users.filter((u) => me.following.includes(u.id) && match(u));
  const people = usePublicProfiles(Boolean(authUid))
    .filter((p) => p.uid !== authUid)
    .map(publicProfileUser)
    .filter(match)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader
        eyebrow="My Dining Circle"
        title={
          <>
            Your dining <em className="text-primary">circle</em>
          </>
        }
      />

      <div className="px-4 sm:px-6 lg:px-0">
        <label className="flex h-11 items-center gap-3 rounded-full border border-border bg-paper px-4 focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search friends and people"
            aria-label="Search friends and people on Yappas"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>

        <h2 className="mb-3 mt-8 text-xl font-semibold">Following · {following.length}</h2>
        <ul className="space-y-3">
          {following.map((u) => (
            <FriendRow key={u.id} user={u} />
          ))}
        </ul>

        {following.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">
            {q.trim() ? "No friends found." : "No friends yet."}
          </p>
        )}

        {authUid && (
          <>
            <h2 className="mb-3 mt-8 text-xl font-semibold">People on Yappas · {people.length}</h2>
            <ul className="space-y-3">
              {people.map((u) => (
                <PersonRow key={u.id} user={u} />
              ))}
            </ul>
            {people.length === 0 && (
              <p className="py-8 text-center text-muted-foreground">
                {q.trim() ? "No one found." : "No one else has joined yet."}
              </p>
            )}
          </>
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

function PersonRow({ user }: { user: User }) {
  return (
    <li className="rounded-2xl bg-card p-3 shadow-soft">
      <Link
        to="/people/$uid"
        params={{ uid: user.firestoreId ?? "" }}
        className="flex min-w-0 items-center gap-3"
      >
        <UserAvatar user={user} size="lg" />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold">{user.name}</p>
          {user.handle && <p className="truncate text-xs text-muted-foreground">@{user.handle}</p>}
        </div>
      </Link>
    </li>
  );
}
