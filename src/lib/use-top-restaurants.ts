import { useEffect, useState } from "react";

import {
  subscribeMyVotes,
  subscribeTopRestaurants,
  type Reaction,
  type TopRestaurantEntry,
} from "@/lib/top-restaurants";

/**
 * Live Top Three for a Firestore user, plus the signed-in visitor's own
 * reactions to it (none when viewing your own list or when signed out).
 */
export function useTopRestaurants(profileUserId: string, voterId: string | null) {
  const [entries, setEntries] = useState<TopRestaurantEntry[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [myVotes, setMyVotes] = useState<Map<string, Reaction>>(new Map());

  useEffect(() => {
    setStatus("loading");
    return subscribeTopRestaurants(
      profileUserId,
      (next) => {
        setEntries(next);
        setStatus("ready");
      },
      (error) => {
        console.error("Couldn't load Top Three from Firestore", error);
        setStatus("error");
      },
    );
  }, [profileUserId]);

  useEffect(() => {
    setMyVotes(new Map());
    if (!voterId || voterId === profileUserId) return;
    return subscribeMyVotes(voterId, profileUserId, setMyVotes, (error) =>
      console.error("Couldn't load your Top Three reactions", error),
    );
  }, [voterId, profileUserId]);

  return { entries, status, myVotes };
}
