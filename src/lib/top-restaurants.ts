import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  GeoPoint,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import type { Restaurant } from "@/lib/types";

export const RESTAURANTS_COLLECTION = "restaurants";
/** One document per ranked pick, keyed `{userId}_{rank}`. */
export const TOP_RESTAURANTS_COLLECTION = "topRestaurants";
/** One document per visitor reaction, keyed `{voterId}_{profileUserId}_{restaurantId}`. */
export const RESTAURANT_VOTES_COLLECTION = "restaurantVotes";
export const TOP_RESTAURANT_RANKS = [1, 2, 3] as const;

export type Reaction = "like" | "dislike";

/** A topRestaurants document: rank, restaurantId, photo, userId, likeCount, dislikeCount. */
export interface TopRestaurantEntry {
  id: string;
  rank: number;
  restaurantId: string;
  photo: string;
  userId: string;
  likeCount: number;
  dislikeCount: number;
}

export const topRestaurantDocId = (userId: string, rank: number) => `${userId}_${rank}`;
export const voteDocId = (voterId: string, profileUserId: string, restaurantId: string) =>
  `${voterId}_${profileUserId}_${restaurantId}`;

const str = (value: unknown) => (typeof value === "string" ? value : "");
const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;

/** Maps a Firestore restaurants document onto the app's restaurant shape. */
export function restaurantFromFirestore(id: string, data: Record<string, unknown>): Restaurant {
  const cuisine = Array.isArray(data["cuisine"])
    ? data["cuisine"].filter((item): item is string => typeof item === "string").join(", ")
    : str(data["cuisine"]);
  const location = data["location"];
  const priceLevel = count(data["priceLevel"]);
  // HQ always falls back to the bundled birthday cover when Firestore has no photo key.
  const cover = str(data["coverPhoto"]) || (id === "yappashq" ? "yappas-hq" : "");
  return {
    id,
    name: str(data["name"]) || "Unnamed restaurant",
    cuisine,
    neighborhood: str(data["city"]),
    city: [str(data["city"]), str(data["state"])].filter(Boolean).join(", "),
    price: Math.min(4, Math.max(1, priceLevel || 1)) as Restaurant["price"],
    image: resolveRestaurantImage(cover),
    blurb: str(data["description"]),
    tags: [],
    lat: location instanceof GeoPoint ? location.latitude : 0,
    lng: location instanceof GeoPoint ? location.longitude : 0,
  };
}

export function topRestaurantFromFirestore(
  id: string,
  data: Record<string, unknown>,
): TopRestaurantEntry {
  return {
    id,
    rank: count(data["rank"]),
    restaurantId: str(data["restaurantId"]),
    photo: str(data["photo"]),
    userId: str(data["userId"]),
    likeCount: count(data["likeCount"]),
    dislikeCount: count(data["dislikeCount"]),
  };
}

/**
 * Works out the writes that turn the saved Top Three into the new picks.
 * A restaurant that stays in the list, even at a different rank, keeps its
 * like and dislike counts; a restaurant that leaves the list is reported so
 * its votes can be cleared.
 */
export function planTopThreeSave(
  userId: string,
  existing: TopRestaurantEntry[],
  picks: string[],
  photoFor: (restaurantId: string) => string,
) {
  const previous = new Map(existing.map((entry) => [entry.restaurantId, entry]));
  const chosen = picks.filter(Boolean).slice(0, TOP_RESTAURANT_RANKS.length);
  const sets = chosen.map((restaurantId, index) => {
    const rank = index + 1;
    const kept = previous.get(restaurantId);
    return {
      id: topRestaurantDocId(userId, rank),
      isNew: !kept,
      data: {
        rank,
        restaurantId,
        photo: photoFor(restaurantId),
        userId,
        likeCount: kept?.likeCount ?? 0,
        dislikeCount: kept?.dislikeCount ?? 0,
      },
    };
  });
  // Only delete rank documents that exist: the rules refuse deleting a missing
  // document, which would fail the whole save.
  const existingIds = new Set(existing.map((entry) => entry.id));
  const deletes = TOP_RESTAURANT_RANKS.slice(chosen.length)
    .map((rank) => topRestaurantDocId(userId, rank))
    .filter((id) => existingIds.has(id));
  const removedRestaurantIds = existing
    .map((entry) => entry.restaurantId)
    .filter((restaurantId) => !chosen.includes(restaurantId));
  return { sets, deletes, removedRestaurantIds };
}

/** Clicking the reaction you already have removes it; the other one switches it. */
export function nextReaction(current: Reaction | null, clicked: Reaction) {
  const next = current === clicked ? null : clicked;
  const delta = (reaction: Reaction) =>
    (next === reaction ? 1 : 0) - (current === reaction ? 1 : 0);
  return { next, likeDelta: delta("like"), dislikeDelta: delta("dislike") };
}

function requireDb() {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  return db;
}

export async function loadRestaurants(): Promise<Restaurant[]> {
  const snapshot = await getDocs(collection(requireDb(), RESTAURANTS_COLLECTION));
  return snapshot.docs
    .filter((document) => document.data()["isActive"] !== false)
    .map((document) => restaurantFromFirestore(document.id, document.data()));
}

/** Firestore `in` / documentId queries accept at most 30 values. */
const FIRESTORE_IN_LIMIT = 30;

/** Loads specific restaurants by id (including inactive), skipping ids that don't exist. */
export async function loadRestaurantsByIds(ids: readonly string[]): Promise<Restaurant[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return [];
  const firestore = requireDb();
  const found: Restaurant[] = [];
  for (let i = 0; i < unique.length; i += FIRESTORE_IN_LIMIT) {
    const chunk = unique.slice(i, i + FIRESTORE_IN_LIMIT);
    if (chunk.length === 1) {
      const snap = await getDoc(doc(firestore, RESTAURANTS_COLLECTION, chunk[0]!));
      if (snap.exists()) found.push(restaurantFromFirestore(snap.id, snap.data()));
      continue;
    }
    const snapshot = await getDocs(
      query(collection(firestore, RESTAURANTS_COLLECTION), where(documentId(), "in", chunk)),
    );
    for (const document of snapshot.docs) {
      found.push(restaurantFromFirestore(document.id, document.data()));
    }
  }
  return found;
}

/** Live Top Three for one user, sorted by rank. */
export function subscribeTopRestaurants(
  userId: string,
  onChange: (entries: TopRestaurantEntry[]) => void,
  onError: (error: Error) => void,
) {
  const topQuery = query(
    collection(requireDb(), TOP_RESTAURANTS_COLLECTION),
    where("userId", "==", userId),
  );
  return onSnapshot(
    topQuery,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((document) => topRestaurantFromFirestore(document.id, document.data()))
          .filter((entry) => entry.rank >= 1 && entry.rank <= 3 && entry.restaurantId)
          .sort((a, b) => a.rank - b.rank),
      ),
    onError,
  );
}

/** Live map of restaurantId → the visitor's own reaction on one profile's Top Three. */
export function subscribeMyVotes(
  voterId: string,
  profileUserId: string,
  onChange: (votes: Map<string, Reaction>) => void,
  onError: (error: Error) => void,
) {
  const votesQuery = query(
    collection(requireDb(), RESTAURANT_VOTES_COLLECTION),
    where("userId", "==", voterId),
    where("profileUserId", "==", profileUserId),
  );
  return onSnapshot(
    votesQuery,
    (snapshot) => {
      const votes = new Map<string, Reaction>();
      snapshot.docs.forEach((document) => {
        const data = document.data();
        const voteType = data["voteType"];
        if (voteType === "like" || voteType === "dislike")
          votes.set(str(data["restaurantId"]), voteType);
      });
      onChange(votes);
    },
    onError,
  );
}

/** Saves the owner's ranked picks and clears votes on restaurants that left the list. */
export async function saveTopThree(
  userId: string,
  existing: TopRestaurantEntry[],
  picks: string[],
  photoFor: (restaurantId: string) => string,
) {
  const database = requireDb();
  const plan = planTopThreeSave(userId, existing, picks, photoFor);
  const batch = writeBatch(database);
  plan.sets.forEach(({ id, isNew, data }) => {
    batch.set(
      doc(database, TOP_RESTAURANTS_COLLECTION, id),
      {
        ...data,
        ...(isNew ? { createdAt: serverTimestamp() } : {}),
      },
      { merge: true },
    );
  });
  plan.deletes.forEach((id) => batch.delete(doc(database, TOP_RESTAURANTS_COLLECTION, id)));
  for (const restaurantId of plan.removedRestaurantIds) {
    const votes = await getDocs(
      query(
        collection(database, RESTAURANT_VOTES_COLLECTION),
        where("profileUserId", "==", userId),
        where("restaurantId", "==", restaurantId),
      ),
    );
    votes.docs.forEach((vote) => batch.delete(vote.ref));
  }
  await batch.commit();
}

/**
 * Records a visitor's like or dislike on another user's Top Three pick, keeping
 * likeCount/dislikeCount in step with the visitor's restaurantVotes document.
 */
export async function reactToTopRestaurant(
  voterId: string,
  entry: TopRestaurantEntry,
  clicked: Reaction,
) {
  const database = requireDb();
  const topRef = doc(database, TOP_RESTAURANTS_COLLECTION, entry.id);
  const voteRef = doc(
    database,
    RESTAURANT_VOTES_COLLECTION,
    voteDocId(voterId, entry.userId, entry.restaurantId),
  );
  await runTransaction(database, async (transaction) => {
    const [top, vote] = await Promise.all([transaction.get(topRef), transaction.get(voteRef)]);
    if (!top.exists()) throw new Error("That restaurant is no longer in this Top Three.");
    const current = vote.data()?.["voteType"];
    const { next, likeDelta, dislikeDelta } = nextReaction(
      current === "like" || current === "dislike" ? current : null,
      clicked,
    );
    // Use the stored numbers as they are: the security rules check new = old + change.
    const data = top.data();
    const stored = (value: unknown) => (typeof value === "number" ? value : 0);
    transaction.update(topRef, {
      likeCount: stored(data["likeCount"]) + likeDelta,
      dislikeCount: stored(data["dislikeCount"]) + dislikeDelta,
    });
    if (next === null) transaction.delete(voteRef);
    else if (vote.exists()) transaction.update(voteRef, { voteType: next });
    else
      transaction.set(voteRef, {
        userId: voterId,
        profileUserId: entry.userId,
        restaurantId: entry.restaurantId,
        voteType: next,
        createdAt: serverTimestamp(),
      });
  });
}
