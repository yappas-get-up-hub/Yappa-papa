import type { User } from "./types";

/** Demo-host account: signs in as sample Alex Rivera and owns the Yappas HQ check-in. */
export const ALEX_RIVERA_EMAIL = "taxthepoor8@gmail.com";

export const ALEX_RIVERA_PROFILE = {
  name: "Alex Rivera",
  handle: "alexeats",
  bio: "Eating my way through Brooklyn, one tasting menu at a time.",
  city: "Brooklyn, NY",
} as const;

export function isAlexRiveraAccount(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase() === ALEX_RIVERA_EMAIL;
}

/** True for the demo-host profile (signed-in Alex or a public profile matching Alex). */
export function isAlexRiveraProfile(user: Pick<User, "name" | "handle">): boolean {
  return (
    user.handle.trim().toLowerCase() === ALEX_RIVERA_PROFILE.handle &&
    user.name.trim().toLowerCase() === ALEX_RIVERA_PROFILE.name.toLowerCase()
  );
}

/** Auto-created HQ birthday posts use this id prefix (`yappashq_${uid}`). */
export function isYappasHqCheckInId(checkInId: string): boolean {
  return checkInId.startsWith("yappashq_");
}
