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
  | { type: "hydrateProfile"; details: Partial<ProfileDetails> }
  | { type: "setProfilePhoto"; photoURL: string }
  | { type: "addCheckIn"; input: NewCheckInInput; id: string; createdAt: string }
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
      const { details } = action;
      return { ...state, users: state.users.map((user) => user.id === me ? {
        ...user, ...details,
        ...(details.birthDate ? { birthday: details.birthDate.slice(5) } : {}),
      } : user) };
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
      return {
        ...state,
        checkIns: [checkIn, ...state.checkIns],
        // Visiting a saved place takes it off the "want to go" list.
        saved: state.saved.filter((id) => id !== action.input.restaurantId),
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
