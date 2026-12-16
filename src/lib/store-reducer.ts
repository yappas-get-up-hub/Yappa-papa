import type { AppState, AspectRatings, CheckIn, User } from "./types";

export type ProfileDetails = Pick<User, "name" | "handle" | "bio" | "city" | "birthDate" | "photoURL">;

export interface NewCheckInInput {
  restaurantId: string;
  photos: string[];
  rating: number;
  aspects: AspectRatings;
  review: string;
  dishes: string[];
  visitDate: string;
}

export type Action =
  | { type: "updateProfile"; details: ProfileDetails }
  | {
      type: "hydrateProfile";
      details: Partial<ProfileDetails>;
      firestoreId?: string;
      /** Alex Rivera demo host keeps the sample dining circle; everyone else clears it. */
      keepSampleFollowing?: boolean;
    }
  | { type: "setProfilePhoto"; photoURL: string }
  | { type: "addCheckIn"; input: NewCheckInInput; id: string; createdAt: string }
  | { type: "updateCheckIn"; checkInId: string; review: string; photos: string[] }
  | { type: "removeCheckIn"; checkInId: string }
  | { type: "toggleLike"; checkInId: string }
  | { type: "addComment"; checkInId: string; text: string; id: string; createdAt: string }
  | { type: "toggleSave"; restaurantId: string }
  | { type: "toggleFollow"; userId: string }
  | { type: "setProfileFavorites"; restaurantIds: string[] }
  | { type: "reactToFavorite"; profileId: string; restaurantId: string; reaction: "like" | "dislike" };

export function reducer(state: AppState, action: Action): AppState {
  const me = state.currentUserId;
  switch (action.type) {
    case "updateProfile": {
      const name = action.details.name.trim();
      const handle = action.details.handle.trim().replace(/^@/, "");
      if (!name || !handle) return state;
      return { ...state, users: state.users.map((user) => user.id === me ? {
        ...user, ...action.details, name, handle, bio: action.details.bio.trim(), city: action.details.city.trim(),
        birthDate: action.details.birthDate || undefined,
        birthday: action.details.birthDate ? action.details.birthDate.slice(5) : undefined,
        photoURL: action.details.photoURL?.trim() || undefined,
      } : user) };
    }
    case "setProfilePhoto": {
      const photoURL = action.photoURL.trim() || undefined;
      return { ...state, users: state.users.map((user) => user.id === me ? { ...user, photoURL } : user) };
    }
    case "hydrateProfile": {
      // Overlay fields loaded from the backend; fields it lacks keep their current values.
      // Empty name/handle must not wipe Google/email identity (breaks the You page slug).
      const { details, firestoreId, keepSampleFollowing } = action;
      const cleaned = Object.fromEntries(
        Object.entries(details).filter(([key, value]) => {
          if (value === undefined) return false;
          if ((key === "name" || key === "handle") && typeof value === "string" && !value.trim()) {
            return false;
          }
          return true;
        }),
      ) as Partial<ProfileDetails>;
      return {
        ...state,
        users: state.users.map((user) =>
          user.id === me
            ? {
                ...user,
                ...cleaned,
                ...(firestoreId
                  ? {
                      firestoreId,
                      // Real accounts leave the sample circle; Alex Rivera keeps it.
                      ...(keepSampleFollowing ? {} : { following: [] as string[] }),
                    }
                  : {}),
                ...(cleaned.birthDate ? { birthday: cleaned.birthDate.slice(5) } : {}),
              }
            : user,
        ),
      };
    }
    case "setProfileFavorites": {
      const visited = new Set(state.checkIns.filter((c) => c.userId === me).map((c) => c.restaurantId));
      const ids = action.restaurantIds;
      if (ids.length > 3 || new Set(ids).size !== ids.length || ids.some((id) => !visited.has(id))) return state;
      return {
        ...state,
        profileFavorites: { ...state.profileFavorites, [me]: ids },
        favoriteReactions: state.favoriteReactions.filter((r) => r.profileId !== me || ids.includes(r.restaurantId)),
      };
    }
    case "reactToFavorite": {
      const currentUser = state.users.find((u) => u.id === me);
      const owner = state.users.find((u) => u.id === action.profileId);
      const friends = currentUser?.following.includes(action.profileId) || owner?.following.includes(me);
      if (action.profileId === me || !friends || !state.profileFavorites[action.profileId]?.includes(action.restaurantId)) return state;
      const matches = (r: AppState["favoriteReactions"][number]) => r.userId === me && r.profileId === action.profileId && r.restaurantId === action.restaurantId;
      const existing = state.favoriteReactions.find(matches);
      const remaining = state.favoriteReactions.filter((r) => !matches(r));
      return {
        ...state,
        favoriteReactions: existing?.reaction === action.reaction ? remaining : [...remaining, {
          userId: me, profileId: action.profileId, restaurantId: action.restaurantId, reaction: action.reaction,
        }],
      };
    }
    case "addCheckIn": {
      const checkIn: CheckIn = {
        id: action.id,
        userId: me,
        createdAt: action.createdAt,
        likes: [],
        comments: [],
        ...action.input,
        rating: Math.min(5, Math.max(0.5, action.input.rating)),
      };
      const without = state.checkIns.filter((c) => c.id !== action.id);
      return {
        ...state,
        checkIns: [checkIn, ...without],
        // Visiting a saved place takes it off the "want to go" list.
        saved: state.saved.filter((id) => id !== action.input.restaurantId),
      };
    }
    case "updateCheckIn": {
      const target = state.checkIns.find((c) => c.id === action.checkInId);
      if (!target || target.userId !== me) return state;
      const photos = action.photos.filter(Boolean).slice(0, 10);
      if (photos.length === 0) return state;
      return {
        ...state,
        checkIns: state.checkIns.map((c) =>
          c.id === action.checkInId
            ? { ...c, review: action.review.trim().slice(0, 500), photos }
            : c,
        ),
      };
    }
    case "removeCheckIn": {
      const target = state.checkIns.find((c) => c.id === action.checkInId);
      if (!target) {
        // Still allow a no-op dispatch when the visit only lived in Firestore.
        return state;
      }
      if (target.userId !== me) return state;
      return {
        ...state,
        checkIns: state.checkIns.filter((c) => c.id !== action.checkInId),
      };
    }
    case "toggleLike":
      return {
        ...state,
        checkIns: state.checkIns.map((c) =>
          c.id === action.checkInId
            ? {
                ...c,
                likes: c.likes.includes(me) ? c.likes.filter((u) => u !== me) : [...c.likes, me],
              }
            : c,
        ),
      };
    case "addComment": {
      const text = action.text.trim();
      if (!text) return state;
      return {
        ...state,
        checkIns: state.checkIns.map((c) =>
          c.id === action.checkInId
            ? {
                ...c,
                comments: [
                  ...c.comments,
                  { id: action.id, userId: me, text, createdAt: action.createdAt },
                ],
              }
            : c,
        ),
      };
    }
    case "toggleSave":
      return {
        ...state,
        saved: state.saved.includes(action.restaurantId)
          ? state.saved.filter((id) => id !== action.restaurantId)
          : [action.restaurantId, ...state.saved],
      };
    case "toggleFollow":
      return {
        ...state,
        users: state.users.map((u) =>
          u.id === me
            ? {
                ...u,
                following: u.following.includes(action.userId)
                  ? u.following.filter((id) => id !== action.userId)
                  : [...u.following, action.userId],
              }
            : u,
        ),
      };
    default:
      return state;
  }
}
