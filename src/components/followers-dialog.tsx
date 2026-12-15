import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { followUser, unfollowUser, useMyFollowing } from "@/lib/follows";
import { matchesPersonQuery } from "@/lib/people-search";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { publicProfileUser, usePublicProfilesByIds } from "@/lib/use-public-profile";
import { userSlug } from "@/lib/user-slug";

interface FollowersStatProps {
  user: User;
  count: number;
  /** Set for real (Firestore) profiles: their followers come from the follows collection. */
  firestoreUid: string | null;
  followerIds: string[];
}

/** The Followers number on a profile; clicking it lists the followers. */
export function FollowersStat({ user, count, firestoreUid, followerIds }: FollowersStatProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setQ("");
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div className="relative">
        <dd className="font-display text-2xl font-semibold tabular-nums">
          {/* The button's ::after layer stretches the click target over the whole stat. */}
          <DialogTrigger asChild>
            <button
              type="button"
              className="tabular-nums underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
              aria-label={`${count} followers. Show followers`}
            >
              {count}
            </button>
          </DialogTrigger>
        </dd>
        <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
          Followers
        </dt>
      </div>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Followers</DialogTitle>
          <DialogDescription>People who follow {user.name}.</DialogDescription>
        </DialogHeader>
        <label className="flex h-10 items-center gap-3 rounded-full border border-border bg-paper px-4 focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search followers"
            aria-label={`Search ${user.name}'s followers`}
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        {open &&
          (firestoreUid ? (
            <FirestoreFollowers
              followerIds={followerIds}
              query={q}
              onNavigate={() => setOpen(false)}
            />
          ) : (
            <SampleFollowers userId={user.id} query={q} onNavigate={() => setOpen(false)} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function FirestoreFollowers({
  followerIds,
  query,
  onNavigate,
}: {
  followerIds: string[];
  query: string;
  onNavigate: () => void;
}) {
  const { me, authUid } = useStore();
  const profiles = usePublicProfilesByIds(followerIds);
  const myFollowing = useMyFollowing(authUid);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (!profiles) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;
  if (profiles.length === 0) return <Empty />;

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

  const people = profiles
    .map((profile) => ({
      uid: profile.uid,
      self: profile.uid === authUid,
      person: profile.uid === authUid ? me : publicProfileUser(profile),
    }))
    .filter(({ person }) => matchesPersonQuery(person, query));

  return (
    <>
      {people.length === 0 && <NoMatch />}
      <ul className="divide-y divide-border">
        {people.map(({ uid, self, person }) => (
          <FollowerRow
            key={uid}
            person={person}
            self={self}
            following={myFollowing.has(uid)}
            busy={busy === uid}
            onToggle={() => void toggle(uid)}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}

function SampleFollowers({
  userId,
  query,
  onNavigate,
}: {
  userId: string;
  query: string;
  onNavigate: () => void;
}) {
  const { state, me, isFollowing, toggleFollow } = useStore();
  const followers = state.users.filter((u) => u.following.includes(userId));
  if (followers.length === 0) return <Empty />;
  const shown = followers.filter((person) => matchesPersonQuery(person, query));
  if (shown.length === 0) return <NoMatch />;
  return (
    <ul className="divide-y divide-border">
      {shown.map((person) => (
        <FollowerRow
          key={person.id}
          person={person}
          self={person.id === me.id}
          following={isFollowing(person.id)}
          busy={false}
          onToggle={() => toggleFollow(person.id)}
          onNavigate={onNavigate}
        />
      ))}
    </ul>
  );
}

function Empty() {
  return <p className="py-6 text-center text-sm text-muted-foreground">No followers yet.</p>;
}

function NoMatch() {
  return <p className="py-6 text-center text-sm text-muted-foreground">No followers found.</p>;
}

function FollowerRow({
  person,
  self,
  following,
  busy,
  onToggle,
  onNavigate,
}: {
  person: User;
  self: boolean;
  following: boolean;
  busy: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  const body = (
    <>
      <UserAvatar user={person} size="lg" />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="truncate font-semibold">{person.name}</p>
        {person.handle && (
          <p className="truncate text-xs text-muted-foreground">@{person.handle}</p>
        )}
      </div>
    </>
  );
  const linkClass = "flex min-w-0 flex-1 items-center gap-3";
  return (
    <li className="flex items-center gap-3 py-3">
      {person.firestoreId && !self ? (
        <Link
          to="/people/$uid"
          params={{ uid: person.firestoreId }}
          className={linkClass}
          onClick={onNavigate}
        >
          {body}
        </Link>
      ) : (
        <Link
          to="/users/$userSlug"
          params={{ userSlug: userSlug(person) }}
          className={linkClass}
          onClick={onNavigate}
        >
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
