export type AspectKey = "food" | "service" | "atmosphere" | "value";

export type AspectRatings = Record<AspectKey, number>;

export interface User {
  id: string;
  name: string;
  handle: string;
  bio: string;
  city: string;
  tone: 1 | 2 | 3 | 4 | 5 | 6;
  following: string[];
  birthday?: string | undefined;
  birthDate?: string | undefined;
  photoURL?: string | undefined;
  /** Firebase Auth uid when this profile is backed by Firestore; its Top Three then comes from topRestaurants. */
  firestoreId?: string | undefined;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  city: string;
  price: 1 | 2 | 3 | 4;
  image: string;
  blurb: string;
  tags: string[];
  lat: number;
  lng: number;
}

export interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface CheckIn {
  id: string;
  userId: string;
  restaurantId: string;
  createdAt: string;
  visitDate: string;
  photos: string[];
  rating: number;
  aspects: AspectRatings;
  review: string;
  dishes: string[];
  likes: string[];
  comments: Comment[];
}

export interface AppState {
  currentUserId: string;
  users: User[];
  restaurants: Restaurant[];
  checkIns: CheckIn[];
  saved: string[];
  profileFavorites: Record<string, string[]>;
  favoriteReactions: { userId: string; profileId: string; restaurantId: string; reaction: "like" | "dislike" }[];
}
