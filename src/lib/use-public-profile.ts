import { useEffect, useState } from "react";

import type { User } from "@/lib/types";
import {
  listPublicProfiles,
  loadPublicProfile,
  subscribePublicProfile,
  type PublicProfile,
} from "@/lib/user-profile";

/** Prefix for store-style ids of Firestore-only people, so they never clash with sample users. */
export const PUBLIC_USER_PREFIX = "fs:";

/** Builds the app's User shape for a real person, with their Top Three keyed by Firestore uid. */
export function publicProfileUser(profile: PublicProfile): User {
  const tone = ([...profile.uid].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6) + 1;
  return {
    id: `${PUBLIC_USER_PREFIX}${profile.uid}`,
    firestoreId: profile.uid,
    name: profile.name || "Yappas member",
    handle: profile.handle,
    bio: profile.bio,
    city: "",
    photoURL: profile.photoURL || undefined,
    tone: tone as User["tone"],
    following: [],
  };
}

type Status = "loading" | "ready" | "missing" | "error";

export function usePublicProfile(uid: string | null) {
  const [state, setState] = useState<{ status: Status; profile: PublicProfile | null }>({
    status: "loading",
    profile: null,
  });
  useEffect(() => {
    if (!uid) {
      setState({ status: "ready", profile: null });
      return;
    }
    setState({ status: "loading", profile: null });
    return subscribePublicProfile(
      uid,
      (profile) => setState({ status: profile ? "ready" : "missing", profile }),
      (error) => {
        console.error("Couldn't load public profile", error);
        setState({ status: "error", profile: null });
      },
    );
  }, [uid]);
  return state;
}

export function usePublicProfiles(enabled: boolean) {
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  useEffect(() => {
    if (!enabled) {
      setProfiles([]);
      return;
    }
    let cancelled = false;
    listPublicProfiles()
      .then((list) => {
        if (!cancelled) setProfiles(list);
      })
      .catch((error: unknown) => console.error("Couldn't load people", error));
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return profiles;
}

/** Public profiles for a list of uids, in the same order; a missing profile gets a placeholder. */
export function usePublicProfilesByIds(uids: string[]) {
  const key = uids.join(",");
  const [state, setState] = useState<{ key: string; profiles: PublicProfile[] } | null>(null);
  useEffect(() => {
    const ids = key ? key.split(",") : [];
    let cancelled = false;
    Promise.all(
      ids.map((uid) =>
        loadPublicProfile(uid)
          .catch(() => null)
          .then((profile) => profile ?? { uid, name: "", handle: "", bio: "", photoURL: "" }),
      ),
    ).then((profiles) => {
      if (!cancelled) setState({ key, profiles });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state?.key === key ? state.profiles : null;
}
