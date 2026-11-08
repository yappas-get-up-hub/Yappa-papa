import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";

import { initialState } from "./mock-data";
import { reducer, type NewCheckInInput, type ProfileDetails } from "./store-reducer";
import type { AppState, CheckIn, Restaurant, User } from "./types";

interface StoreValue {
  updateProfile: (details: ProfileDetails) => void;
  state: AppState;
  me: User;
  getUser: (id: string) => User | undefined;
  getRestaurant: (id: string) => Restaurant | undefined;
  addCheckIn: (input: NewCheckInInput) => CheckIn;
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

  const value = useMemo<StoreValue>(() => {
    const userMap = new Map(state.users.map((u) => [u.id, u]));
    const restaurantMap = new Map(state.restaurants.map((r) => [r.id, r]));
    const me = userMap.get(state.currentUserId);
    if (!me) throw new Error("Current profile not found");
    return {
      state,
      me,
      updateProfile: (details) => dispatch({ type: "updateProfile", details }),
      setProfileFavorites: (restaurantIds) => dispatch({ type: "setProfileFavorites", restaurantIds }),
      reactToFavorite: (profileId, restaurantId, reaction) => dispatch({ type: "reactToFavorite", profileId, restaurantId, reaction }),
      getUser: (id) => userMap.get(id),
      getRestaurant: (id) => restaurantMap.get(id),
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
  }, [state]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
