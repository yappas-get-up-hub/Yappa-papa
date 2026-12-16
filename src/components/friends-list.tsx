import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { GlassBackLink, PushPageHeader } from "@/components/push-page-header";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import {
  followUser,
  mutualFollowIds,
  unfollowUser,
  useFollows,
  useMyFollowing,
} from "@/lib/follows";
import { matchesPersonQuery } from "@/lib/people-search";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { publicProfileUser, usePublicProfilesByIds } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";

/**
 * A person's Friends page: only people who follow each other with them. Works for your own
 * profile and anyone else's; each row shows whether *you* follow that friend.
 */
export function FriendsList({ subject }: { subject: User }) {
  const { me, authUid } = useStore();
  const [q, setQ] = useState("");
  const isMe = subject.id === me.id;
  const profileUid = isMe ? authUid : (subject.firestoreId ?? null);
  const heading = isMe ? "Friends" : `${subject.name}'s friends`;
  const back =
    subject.firestoreId && !isMe ? (
      <GlassBackLink
        to="/people/$uid"
        params={{ uid: subject.firestoreId }}
        aria-label={`Back to ${subject.name}`}
      />
    ) : (
      <GlassBackLink
        to="/users/$userSlug"
        params={{ userSlug: userSlug(subject) }}
        aria-label={`Back to ${isMe ? "You" : subject.name}`}
      />
    );

  return (
    <div>
      <PushPageHeader title={heading} back={back} />
      <div className="hidden lg:block">
        <PageHeader
          eyebrow="Friends"
          title={
            <>
              {isMe ? "Your" : `${subject.name}'s`} <em className="text-primary">friends</em>
            </>
          }
        />
      </div>
      <div className="px-4 sm:px-6 lg:px-0">
        <label className="mb-8 flex h-11 items-center gap-3 rounded-full border border-border bg-paper px-4 focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isMe ? "Search friends" : `Search ${subject.name}'s friends`}
            aria-label={isMe ? "Search friends" : `Search ${subject.name}'s friends`}
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        {profileUid ? (
          <FirestoreFriends profileUid={profileUid} query={q} empty={emptyText(subject, isMe)} />
        ) : (
          <SampleFriends subject={subject} query={q} empty={emptyText(subject, isMe)} />
        )}
      </div>
    </div>
  );
}

function emptyText(subject: User, isMe: boolean) {
  return isMe
    ? "No friends yet. Friends are people you follow who follow you back."
    : `${subject.name} has no friends yet. Friends are people who follow each other.`;
}

function FirestoreFriends({
  profileUid,
  query,
  empty,
}: {
  profileUid: string;
  query: string;
  empty: string;
}) {
  const { me, authUid } = useStore();
  const follows = useFollows(profileUid, authUid);
  const friendIds = mutualFollowIds(follows.followerIds, follows.followingIds);
  const profiles = usePublicProfilesByIds(follows.status === "ready" ? friendIds : []);
  const myFollowing = useMyFollowing(authUid) ?? new Set<string>();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (follows.status === "error") return <Message text="Couldn't load friends." />;
  if (follows.status === "loading" || !profiles) return <Message text="Loading…" />;
  if (profiles.length === 0) return <Message text={empty} />;

  const toggle = async (uid: string) => {
    if (!authUid) return;
    setBusy(uid);
    setError("");
    try {
      if (myFollowing.has(uid)) await unfollowUser(authUid, uid);
      else await followUser(authUid, uid);
    } catch (err) {
      console.error("Couldn't update follow", err);
      setError("Couldn't update. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const friends = profiles
    .map((profile) => (profile.uid === authUid ? me : publicProfileUser(profile)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = friends.filter((friend) => matchesPersonQuery(friend, query));
  return (
    <>
      <FriendCount count={friends.length} />
      {shown.length === 0 && <Message text="No friends found." />}
      <ul className="space-y-3">
        {shown.map((friend) => {
          const uid = friend.id === me.id ? (authUid ?? "") : (friend.firestoreId ?? "");
          return (
            <FriendRow
              key={uid}
              friend={friend}
              self={friend.id === me.id}
              following={myFollowing.has(uid)}
              busy={busy === uid}
              onToggle={() => void toggle(uid)}
            />
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}

function SampleFriends({ subject, query, empty }: { subject: User; query: string; empty: string }) {
  const { state, me, isFollowing, toggleFollow } = useStore();
  const friends = state.users.filter(
    (u) =>
      u.id !== subject.id && subject.following.includes(u.id) && u.following.includes(subject.id),
  );
  if (friends.length === 0) return <Message text={empty} />;
  const shown = friends.filter((friend) => matchesPersonQuery(friend, query));
  return (
    <>
      <FriendCount count={friends.length} />
      {shown.length === 0 && <Message text="No friends found." />}
      <ul className="space-y-3">
        {shown.map((friend) => (
          <FriendRow
            key={friend.id}
            friend={friend}
            self={friend.id === me.id}
            following={isFollowing(friend.id)}
            busy={false}
            onToggle={() => toggleFollow(friend.id)}
          />
        ))}
      </ul>
    </>
  );
}

function FriendCount({ count }: { count: number }) {
  return <h2 className="mb-3 text-xl font-semibold">Friends · {count}</h2>;
}

function Message({ text }: { text: string }) {
  return <p className="py-8 text-center text-muted-foreground">{text}</p>;
}

function FriendRow({
  friend,
  self,
  following,
  busy,
  onToggle,
}: {
  friend: User;
  self: boolean;
  following: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  const body = (
    <>
      <UserAvatar user={friend} size="lg" />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="truncate font-semibold">{friend.name}</p>
        {friend.handle && (
          <p className="truncate text-xs text-muted-foreground">@{friend.handle}</p>
        )}
      </div>
    </>
  );
  const linkClass = "flex min-w-0 flex-1 items-center gap-3";
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
      {friend.firestoreId && !self ? (
        <Link to="/people/$uid" params={{ uid: friend.firestoreId }} className={linkClass}>
          {body}
        </Link>
      ) : (
        <Link to="/users/$userSlug" params={{ userSlug: userSlug(friend) }} className={linkClass}>
          {body}
        </Link>
      )}
      {self ? (
        <span className="text-xs font-medium text-muted-foreground">You</span>
      ) : (
        <Button
          size="sm"
          variant={following ? "outline" : "ink"}
          disabled={busy}
          aria-pressed={following}
          onClick={onToggle}
        >
          {following ? "Following" : "Follow"}
        </Button>
      )}
    </li>
  );
}
