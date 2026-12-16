import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";

import { db } from "@/lib/firebase";

/**
 * One document per follow, keyed {followerId}_{followingId}:
 *   followerId  → the person who follows (always the signed-in user when written)
 *   followingId → the person being followed
 *   createdAt   → server time of the follow
 * Followers of X are the documents where followingId == X; whom X follows are those where followerId == X.
 */
export const FOLLOWS_COLLECTION = "follows";

export const followDocId = (followerId: string, followingId: string) =>
  `${followerId}_${followingId}`;

export async function followUser(followerId: string, followingId: string) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  if (followerId === followingId) throw new Error("You can't follow yourself.");
  await setDoc(doc(db, FOLLOWS_COLLECTION, followDocId(followerId, followingId)), {
    followerId,
    followingId,
    createdAt: serverTimestamp(),
  });
}

export async function unfollowUser(followerId: string, followingId: string) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  await deleteDoc(doc(db, FOLLOWS_COLLECTION, followDocId(followerId, followingId)));
}

type Status = "loading" | "ready" | "error";

export interface FollowState {
  status: Status;
  /** Whether the viewer follows this profile. */
  isFollowing: boolean;
  followerCount: number;
  followingCount: number;
  /** Firebase uids of this profile's followers. */
  followerIds: string[];
  /** Firebase uids this profile follows. */
  followingIds: string[];
}

/** Live follow data for a Firestore-backed profile, as seen by the signed-in viewer. */
export function useFollows(profileUid: string | null, viewerUid: string | null): FollowState {
  const [state, setState] = useState<FollowState>({
    status: "loading",
    isFollowing: false,
    followerCount: 0,
    followingCount: 0,
    followerIds: [],
    followingIds: [],
  });

  useEffect(() => {
    const firestore = db;
    if (!profileUid || !viewerUid || !firestore) {
      setState({
        status: "ready",
        isFollowing: false,
        followerCount: 0,
        followingCount: 0,
        followerIds: [],
        followingIds: [],
      });
      return;
    }
    setState((prev) => ({ ...prev, status: "loading" }));
    const follows = collection(firestore, FOLLOWS_COLLECTION);
    const fail = (error: Error) => {
      console.error("Couldn't load follows", error);
      setState((prev) => ({ ...prev, status: "error" }));
    };
    const unsubscribers = [
      onSnapshot(
        query(follows, where("followingId", "==", profileUid)),
        (snapshot) =>
          setState((prev) => ({
            ...prev,
            status: "ready",
            followerCount: snapshot.size,
            followerIds: snapshot.docs
              .map((d) => d.get("followerId") as unknown)
              .filter((id): id is string => typeof id === "string"),
            isFollowing: snapshot.docs.some((d) => d.id === followDocId(viewerUid, profileUid)),
          })),
        fail,
      ),
      onSnapshot(
        query(follows, where("followerId", "==", profileUid)),
        (snapshot) =>
          setState((prev) => ({
            ...prev,
            followingCount: snapshot.size,
            followingIds: snapshot.docs
              .map((d) => d.get("followingId") as unknown)
              .filter((id): id is string => typeof id === "string"),
          })),
        fail,
      ),
    ];
    return () => unsubscribers.forEach((stop) => stop());
  }, [profileUid, viewerUid]);

  return state;
}

/** Live set of Firebase uids the signed-in user follows. Null while the first snapshot loads. */
export function useMyFollowing(viewerUid: string | null): Set<string> | null {
  const [state, setState] = useState<{ uid: string | null; ids: Set<string> } | null>(null);
  useEffect(() => {
    const firestore = db;
    if (!viewerUid || !firestore) {
      setState({ uid: null, ids: new Set() });
      return;
    }
    setState(null);
    return onSnapshot(
      query(collection(firestore, FOLLOWS_COLLECTION), where("followerId", "==", viewerUid)),
      (snapshot) =>
        setState({
          uid: viewerUid,
          ids: new Set(
            snapshot.docs
              .map((d) => d.get("followingId") as unknown)
              .filter((id): id is string => typeof id === "string"),
          ),
        }),
      (error) => {
        console.error("Couldn't load who you follow", error);
        setState({ uid: viewerUid, ids: new Set() });
      },
    );
  }, [viewerUid]);
  if (!viewerUid) return new Set();
  return state?.uid === viewerUid ? state.ids : null;
}

/** Friends are people who follow each other: in both the followers and the following list. */
export function mutualFollowIds(followerIds: readonly string[], followingIds: readonly string[]) {
  const following = new Set(followingIds);
  return [...new Set(followerIds.filter((id) => following.has(id)))].sort();
}

export function mutualFollowCount(followerIds: readonly string[], followingIds: readonly string[]) {
  return mutualFollowIds(followerIds, followingIds).length;
}
