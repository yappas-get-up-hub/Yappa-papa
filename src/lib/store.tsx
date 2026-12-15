import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";

import { useAuth } from "./auth";
import {
  deleteCheckIn,
  saveCheckIn,
  updateCheckIn,
  type CheckInDraft,
  type CheckInEditInput,
} from "./check-ins";
import { initialState } from "./mock-data";
import { reducer, type NewCheckInInput, type ProfileDetails } from "./store-reducer";
import type { AppState, CheckIn, Restaurant, User } from "./types";
import { backfillRestaurantCoversOnce } from "./backfill-restaurant-covers";
import { loadRestaurants } from "./top-restaurants";
import { ensureYappasHqCheckIn } from "./yappas-hq";
import {
  loadUserProfile,
  savePublicProfile,
  saveUserPhoto,
  saveUserProfile,
  type BirthdayFormat,
} from "./user-profile";

/** "local" = no signed-in Firebase user, so profile edits stay in memory. */
export type ProfileSync = "local" | "loading" | "ready" | "error";

interface StoreValue {
  /** Applies the change locally, then saves it to the signed-in user's Firestore document. */
  updateProfile: (details: ProfileDetails) => Promise<void>;
  /** Saves just the profile image right away; an empty string removes it. */
  updateProfilePhoto: (photoURL: string) => Promise<void>;
  profileSync: ProfileSync;
  state: AppState;
  me: User;
  getUser: (id: string) => User | undefined;
  /** Finds a restaurant in the sample data or, failing that, in the Firestore restaurants collection. */
  getRestaurant: (id: string) => Restaurant | undefined;
  /** Firebase Auth uid of the signed-in person, or null when signed out. */
  authUid: string | null;
  /** Restaurants from the Firestore restaurants collection (empty until loaded or when signed out). */
  firestoreRestaurants: Restaurant[];
  /** Merges a newly created/ensured Firestore restaurant into the local catalog cache. */
  registerFirestoreRestaurant: (restaurant: Restaurant) => void;
  addCheckIn: (input: NewCheckInInput) => CheckIn;
  /**
   * Posts a check-in from the check-in page. Signed in, the photos go to Firebase Storage and the
   * check-in to Firestore checkIns before it is added to the feed; signed out, it stays local.
   */
  postCheckIn: (draft: CheckInDraft) => Promise<CheckIn>;
  /** Deletes your check-in from Firestore (when signed in) and removes it from the local feed. */
  removeCheckIn: (checkInId: string) => Promise<void>;
  /** Edits only the review text and photos on your check-in. */
  editCheckIn: (checkInId: string, edit: CheckInEditInput) => Promise<void>;
  toggleLike: (checkInId: string) => void;
  addComment: (checkInId: string, text: string) => void;
  toggleSave: (restaurantId: string) => void;
  toggleFollow: (userId: string) => void;
  isSaved: (restaurantId: string) => boolean;
  isFollowing: (userId: string) => boolean;
  setProfileFavorites: (restaurantIds: string[]) => void;
  reactToFavorite: (profileId: string, restaurantId: string, reaction: "like" | "dislike") => void;
}

// Share one context object across module copies: when the dev server reloads
// this module mid-session, an open tab can hold the old provider while lazy
// chunks import a fresh copy of this file. A per-module context would return
// null there and crash every page; a global instance keeps them compatible.
const globalForStore = globalThis as { __yappasStoreContext?: React.Context<StoreValue | null> };
const StoreContext = (globalForStore.__yappasStoreContext ??= createContext<StoreValue | null>(null));

let counter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { user: authUser } = useAuth();
  const authUid = authUser?.uid ?? null;
  const [profileSync, setProfileSync] = useState<ProfileSync>("local");
  const [firestoreRestaurants, setFirestoreRestaurants] = useState<Restaurant[]>([]);
  const birthdayFormat = useRef<BirthdayFormat>("string");

  // Load the signed-in user's profile document and overlay it on the current user.
  useEffect(() => {
    if (!authUser) {
      setProfileSync("local");
      return;
    }
    let cancelled = false;
    setProfileSync("loading");
    loadUserProfile(authUser.uid)
      .then((loaded) => {
        if (cancelled) return;
        if (!loaded) return setProfileSync("local");
        birthdayFormat.current = loaded.birthdayFormat;
        // Fall back to the Google account for name and photo the document doesn't have yet.
        const fallback = {
          ...(authUser.displayName ? { name: authUser.displayName } : {}),
          ...(authUser.photoURL ? { photoURL: authUser.photoURL } : {}),
        };
        const details = { ...fallback, ...loaded.details };
        dispatch({ type: "hydrateProfile", details });
        setProfileSync("ready");
        // Keep the public copy (name, username, bio, photo) current so others can open this profile.
        savePublicProfile(authUser.uid, details).catch((error: unknown) =>
          console.error("Couldn't publish public profile", error),
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("Couldn't load profile from Firestore", error);
        setProfileSync("error");
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  // Restaurants from Firestore, used by the Top Three picker; reading them requires sign-in.
  // After the first load, backfill Mapbox covers onto older places (previous check-ins) that
  // were saved without a coverPhoto. Also ensure Yappas HQ exists as a real check-in.
  useEffect(() => {
    if (!authUid) {
      setFirestoreRestaurants([]);
      return;
    }
    let cancelled = false;
    const storeUserId = state.currentUserId;
    loadRestaurants()
      .then(async (restaurants) => {
        if (cancelled) return;
        setFirestoreRestaurants(restaurants);
        try {
          const hq = await ensureYappasHqCheckIn(authUid, storeUserId);
          if (cancelled) return;
          setFirestoreRestaurants((list) => {
            if (list.some((r) => r.id === hq.restaurant.id)) {
              return list.map((r) => (r.id === hq.restaurant.id ? hq.restaurant : r));
            }
            return [hq.restaurant, ...list];
          });
          // Keep the feed in sync with the real Firestore HQ check-in (upsert by id).
          dispatch({
            type: "addCheckIn",
            id: hq.checkIn.id,
            createdAt: hq.checkIn.createdAt,
            input: {
              restaurantId: hq.checkIn.restaurantId,
              photos: hq.checkIn.photos,
              rating: hq.checkIn.rating,
              aspects: hq.checkIn.aspects,
              review: hq.checkIn.review,
              dishes: hq.checkIn.dishes,
              visitDate: hq.checkIn.visitDate,
            },
          });
        } catch (error: unknown) {
          console.error("Couldn't ensure Yappas HQ check-in", error);
        }
        return backfillRestaurantCoversOnce((restaurant) => {
          if (cancelled) return;
          setFirestoreRestaurants((list) =>
            list.map((r) => (r.id === restaurant.id ? restaurant : r)),
          );
        }).then((withCovers) => {
          if (!cancelled) setFirestoreRestaurants(withCovers);
        });
      })
      .catch((error: unknown) => console.error("Couldn't load restaurants from Firestore", error));
    return () => {
      cancelled = true;
    };
  }, [authUid, state.currentUserId]);

  const registerFirestoreRestaurant = (restaurant: Restaurant) => {
    setFirestoreRestaurants((list) => {
      if (list.some((r) => r.id === restaurant.id)) {
        return list.map((r) => (r.id === restaurant.id ? restaurant : r));
      }
      return [restaurant, ...list];
    });
  };

  const value = useMemo<StoreValue>(() => {
    const userMap = new Map(state.users.map((u) => [u.id, u]));
    const restaurantMap = new Map(
      [...firestoreRestaurants, ...state.restaurants].map((r) => [r.id, r]),
    );
    const me = userMap.get(state.currentUserId);
    if (!me) throw new Error("Current profile not found");
    return {
      state,
      me,
      profileSync,
      updateProfile: async (details) => {
        // Never write form values that weren't loaded from the document first.
        if (authUid && profileSync !== "ready") throw new Error("Your profile hasn't loaded yet, so it can't be saved.");
        dispatch({ type: "updateProfile", details });
        if (authUid) await saveUserProfile(authUid, details, birthdayFormat.current);
      },
      updateProfilePhoto: async (photoURL) => {
        if (authUid && profileSync !== "ready") throw new Error("Your profile hasn't loaded yet, so it can't be saved.");
        if (authUid) await saveUserPhoto(authUid, photoURL);
        dispatch({ type: "setProfilePhoto", photoURL });
      },
      setProfileFavorites: (restaurantIds) => dispatch({ type: "setProfileFavorites", restaurantIds }),
      reactToFavorite: (profileId, restaurantId, reaction) => dispatch({ type: "reactToFavorite", profileId, restaurantId, reaction }),
      getUser: (id) => userMap.get(id),
      getRestaurant: (id) => restaurantMap.get(id),
      authUid,
      firestoreRestaurants,
      registerFirestoreRestaurant,
      addCheckIn: (input) => {
        const id = uid("c");
        const createdAt = new Date().toISOString();
        dispatch({ type: "addCheckIn", input, id, createdAt });
        return {
          ...input,
          id,
          createdAt,
          userId: state.currentUserId,
          likes: [],
          comments: [],
        };
      },
      postCheckIn: async (draft) => {
        const { files, previews, aspects, ...rest } = draft;
        const visitedAt = new Date().toISOString();
        const saved = authUid ? await saveCheckIn(authUid, rest, aspects, files, visitedAt) : null;
        const id = saved?.id ?? uid("c");
        const createdAt = visitedAt;
        // Check-in photos are only the user's uploads — restaurant hero comes from Mapbox coverPhoto.
        const photos = saved ? saved.photos : previews;
        const input: NewCheckInInput = {
          ...rest,
          review: rest.review.trim(),
          // The feed shows a rating for every detail; unrated ones follow the overall rating.
          aspects: {
            food: aspects.food || Math.round(rest.rating),
            service: aspects.service || Math.round(rest.rating),
            atmosphere: aspects.atmosphere || Math.round(rest.rating),
            value: aspects.value || Math.round(rest.rating),
          },
          photos,
          visitDate: visitedAt,
        };
        dispatch({ type: "addCheckIn", input, id, createdAt });
        return { ...input, id, createdAt, userId: state.currentUserId, likes: [], comments: [] };
      },
      removeCheckIn: async (checkInId) => {
        const existing = state.checkIns.find((checkIn) => checkIn.id === checkInId);
        if (
          existing &&
          existing.userId !== state.currentUserId &&
          existing.userId !== authUid
        ) {
          throw new Error("You can only remove your own check-ins.");
        }
        // Sample mock posts (c1, c2, …) are local-only; real visits use Firestore ids.
        if (authUid && !/^c\d+$/.test(checkInId)) {
          await deleteCheckIn(authUid, checkInId);
        }
        dispatch({ type: "removeCheckIn", checkInId });
      },
      editCheckIn: async (checkInId, edit) => {
        const existing = state.checkIns.find((checkIn) => checkIn.id === checkInId);
        if (
          existing &&
          existing.userId !== state.currentUserId &&
          existing.userId !== authUid
        ) {
          throw new Error("You can only edit your own check-ins.");
        }
        let review: string;
        let photos: string[];
        if (authUid && !/^c\d+$/.test(checkInId)) {
          const saved = await updateCheckIn(authUid, checkInId, edit);
          review = saved.review;
          photos = saved.photos;
        } else {
          // Signed out / sample posts: keep existing URLs and local object-URL previews.
          review = edit.review.trim().slice(0, 500);
          photos = [
            ...edit.keepPhotos,
            ...edit.addFiles.map((file) => URL.createObjectURL(file)),
          ]
            .filter(Boolean)
            .slice(0, 10);
          if (photos.length === 0) throw new Error("Add at least one photo.");
        }
        dispatch({ type: "updateCheckIn", checkInId, review, photos });
      },
      toggleLike: (checkInId) => dispatch({ type: "toggleLike", checkInId }),
      addComment: (checkInId, text) =>
        dispatch({
          type: "addComment",
          checkInId,
          text,
          id: uid("cm"),
          createdAt: new Date().toISOString(),
        }),
      toggleSave: (restaurantId) => dispatch({ type: "toggleSave", restaurantId }),
      toggleFollow: (userId) => dispatch({ type: "toggleFollow", userId }),
      isSaved: (restaurantId) => state.saved.includes(restaurantId),
      isFollowing: (userId) => me.following.includes(userId),
    };
  }, [state, authUid, profileSync, firestoreRestaurants, registerFirestoreRestaurant]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
