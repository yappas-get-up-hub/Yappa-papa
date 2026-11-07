import type { AppState, AspectRatings, CheckIn } from "./types";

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
  | { type: "addCheckIn"; input: NewCheckInInput; id: string; createdAt: string }
  | { type: "toggleLike"; checkInId: string }
  | { type: "addComment"; checkInId: string; text: string; id: string; createdAt: string }
  | { type: "toggleSave"; restaurantId: string }
  | { type: "toggleFollow"; userId: string };

export function reducer(state: AppState, action: Action): AppState {
  const me = state.currentUserId;
  switch (action.type) {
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
