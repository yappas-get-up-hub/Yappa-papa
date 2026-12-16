import type { AppState, User } from "./types";

/** Fixed "now" for sample relative times so server and browser render identical text. */
export const REFERENCE_NOW = new Date("2026-11-07T02:00:00Z").getTime();

export const CURRENT_USER_ID = "me";

export const users: User[] = [
  {
    id: "me",
    name: "Alex Rivera",
    handle: "alexeats",
    bio: "Eating my way through Brooklyn, one tasting menu at a time.",
    city: "Brooklyn, NY",
    tone: 1,
    following: ["priya", "jonah", "sofia", "kenji", "leila", "marcus"],
  },
  {
    id: "priya",
    birthday: "11-12",
    name: "Priya Shah",
    handle: "priyaplates",
    bio: "Pasta purist. Will cross boroughs for good bread.",
    city: "Manhattan, NY",
    tone: 2,
    following: ["me", "sofia", "leila"],
  },
  {
    id: "jonah",
    birthday: "11-19",
    name: "Jonah Becker",
    handle: "jonahb",
    bio: "Taco cartographer. Natural wine apologist.",
    city: "Bushwick, NY",
    tone: 3,
    following: ["me", "marcus"],
  },
  {
    id: "sofia",
    birthday: "12-03",
    name: "Sofia Marchetti",
    handle: "sofiam",
    bio: "Food writer. Pizza is a personality.",
    city: "Williamsburg, NY",
    tone: 5,
    following: ["me", "priya"],
  },
  {
    id: "kenji",
    birthday: "01-08",
    name: "Kenji Watanabe",
    handle: "kenji.w",
    bio: "Counter seats only. Ramen > everything.",
    city: "East Village, NY",
    tone: 4,
    following: ["me"],
  },
  {
    id: "leila",
    birthday: "12-15",
    name: "Leila Haddad",
    handle: "leilah",
    bio: "Brunch committee chair. Mezze maximalist.",
    city: "Greenpoint, NY",
    tone: 6,
    following: ["me", "priya"],
  },
  {
    id: "marcus",
    birthday: "02-21",
    name: "Marcus Bell",
    handle: "marcusb",
    bio: "Steak, martinis, and long dinners.",
    city: "Flatiron, NY",
    tone: 2,
    following: ["me", "jonah"],
  },
  {
    id: "nora",
    name: "Nora Lindqvist",
    handle: "noraeats",
    bio: "Pastry chef on her days off.",
    city: "Fort Greene, NY",
    tone: 3,
    following: [],
  },
];

/** Places and visits come from Firestore once signed in — no seeded catalog. */
export const restaurants: AppState["restaurants"] = [];
export const checkIns: AppState["checkIns"] = [];

export const initialState: AppState = {
  currentUserId: CURRENT_USER_ID,
  users,
  restaurants,
  checkIns,
  saved: [],
  profileFavorites: Object.fromEntries(users.map((user) => [user.id, [] as string[]])),
  favoriteReactions: [],
};
