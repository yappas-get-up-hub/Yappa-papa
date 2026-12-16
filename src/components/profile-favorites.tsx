import { Link } from "@tanstack/react-router";
import { Check, Pencil, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useId, useState } from "react";

import { FirestoreTopThree } from "@/components/firestore-top-three";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { restaurantSlug } from "@/lib/restaurant-slug";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";

export function ProfileFavorites({
  user,
  hideHeading = false,
}: {
  user: User;
  /** When true, omit the "Top three" title (e.g. mobile collapsible already shows it). */
  hideHeading?: boolean;
}) {
  const { me, authUid } = useStore();
  // Your own profile, when signed in, and any Firestore-backed profile use topRestaurants;
  // sample-data profiles keep the in-memory list.
  const firestoreId = user.id === me.id ? authUid : user.firestoreId;
  const sample = <SampleProfileFavorites user={user} hideHeading={hideHeading} />;
  if (firestoreId) {
    return (
      <FirestoreTopThree
        profileUserId={firestoreId}
        fallback={sample}
        hideHeading={hideHeading}
      />
    );
  }
  return sample;
}

function SampleProfileFavorites({
  user,
  hideHeading = false,
}: {
  user: User;
  hideHeading?: boolean;
}) {
  const headingId = useId();
  const { state, me, getRestaurant, setProfileFavorites, reactToFavorite, getUser } = useStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const isMe = user.id === me.id;
  const favorites = state.profileFavorites[user.id] ?? [];
  const visitedIds = new Set(state.checkIns.filter((c) => c.userId === user.id).map((c) => c.restaurantId));
  const visited = state.restaurants.filter((r) => visitedIds.has(r.id));
  const canReact = !isMe && (me.following.includes(user.id) || user.following.includes(me.id));

  return (
    <section className={hideHeading ? "mt-0" : "mt-6 lg:mt-0"} aria-labelledby={headingId}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className={hideHeading ? "sr-only" : "font-display text-2xl font-semibold"}
        >
          Top three
        </h2>
        {isMe && !editing && <Button variant="ghost" size="icon-sm" aria-label="Edit top three" title="Edit top three" onClick={() => { setDraft([...favorites]); setEditing(true); }}><Pencil /></Button>}
        {editing && <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Cancel editing" title="Cancel" onClick={() => setEditing(false)}><X /></Button>
          <Button size="icon-sm" aria-label="Save top three" title="Save top three" onClick={() => { setProfileFavorites(draft.filter(Boolean)); setEditing(false); }}><Check /></Button>
        </div>}
      </div>
      {editing ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => <div key={index} className="flex items-center gap-3">
            <span className="w-5 shrink-0 font-display text-xl text-muted-foreground">{index + 1}</span>
            <Select value={draft[index] || "none"} onValueChange={(value) => setDraft((prev) => { const next = [...prev]; next[index] = value === "none" ? "" : value; return next; })}>
              <SelectTrigger aria-label={`Restaurant ${index + 1}`}><SelectValue placeholder="Choose a restaurant" /></SelectTrigger>
              <SelectContent><SelectItem value="none">No restaurant</SelectItem>{visited.map((r) => <SelectItem key={r.id} value={r.id} disabled={draft.includes(r.id) && draft[index] !== r.id}>{r.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>)}
          {visited.length === 0 && <p className="text-sm text-muted-foreground">No visited restaurants yet.</p>}
        </div>
      ) : favorites.length === 0 ? <p className="text-sm text-muted-foreground">No favorites chosen yet.</p> : (
        <ol className="divide-y divide-border">
          {favorites.map((id, index) => {
            const restaurant = getRestaurant(id);
            if (!restaurant) return null;
            const reactions = state.favoriteReactions.filter((r) => r.profileId === user.id && r.restaurantId === id);
            const mine = reactions.find((r) => r.userId === me.id)?.reaction;
            return <li key={id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-5 shrink-0 font-display text-2xl text-muted-foreground">{index + 1}</span>
              <Link to="/restaurants/$restaurantSlug" params={{ restaurantSlug: restaurantSlug(restaurant) }} className="flex min-w-0 flex-1 items-center gap-3">
                {restaurant.image ? (
                  <img src={restaurant.image} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="h-14 w-14 shrink-0 rounded-lg venue-cover" aria-hidden />
                )}
                <div className="min-w-0"><p className="font-display text-lg font-semibold leading-tight">{restaurant.name}</p><p className="text-xs text-muted-foreground">{restaurant.cuisine} · {restaurant.neighborhood}</p></div>
              </Link>
              <div className="ml-auto flex shrink-0 gap-1">
                {(["like", "dislike"] as const).map((reaction) => {
                  const voters = reactions.filter((r) => r.reaction === reaction);
                  const Icon = reaction === "like" ? ThumbsUp : ThumbsDown;
                  const label = `${reaction === "like" ? "Like" : "Dislike"} ${restaurant.name}`;
                  const names = voters.map((r) => getUser(r.userId)?.name).filter(Boolean).join(", ");
                  return canReact ? <Button key={reaction} variant={mine === reaction ? "secondary" : "ghost"} size="sm" className="min-w-14 px-2" aria-label={label} aria-pressed={mine === reaction} title={names ? `${label}: ${names}` : label} onClick={() => reactToFavorite(user.id, id, reaction)}><Icon /><span className="tabular-nums">{voters.length}</span></Button> : <span key={reaction} className="inline-flex min-w-12 items-center justify-center gap-1.5 text-xs text-muted-foreground" aria-label={`${voters.length} ${reaction}s for ${restaurant.name}`} title={names || `No ${reaction}s yet`}><Icon className="h-4 w-4" /><span className="tabular-nums">{voters.length}</span></span>;
                })}
              </div>
            </li>;
          })}
        </ol>
      )}
    </section>
  );
}