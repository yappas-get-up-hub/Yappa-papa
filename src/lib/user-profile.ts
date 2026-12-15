import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { ProfileDetails } from "@/lib/store-reducer";

/** Firestore collection holding one document per signed-in user, keyed by Firebase Auth uid. */
export const USERS_COLLECTION = "users";

/**
 * Firestore field → profile form field:
 *   bio      → About you
 *   birthday → Birthday   (YYYY-MM-DD string, or a Firestore Timestamp)
 *   city     → Location
 *   handle   → Username
 *   name     → Full name
 *   photoURL → Profile image
 */
export interface FirestoreUserProfile {
  bio?: string;
  birthday?: string | Timestamp;
  city?: string;
  handle?: string;
  name?: string;
  photoURL?: string;
}

export type BirthdayFormat = "string" | "timestamp";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (value: unknown) => (typeof value === "string" ? value : undefined);

function birthdayToDate(value: unknown): string | undefined {
  if (value instanceof Timestamp) return value.toDate().toISOString().slice(0, 10);
  if (typeof value === "string" && DATE_RE.test(value)) return value;
  return undefined;
}

/** Map a Firestore user document onto profile fields, keeping only fields that are present and well-typed. */
export function fromFirestoreUser(data: Record<string, unknown>): Partial<ProfileDetails> {
  const mapped: Record<keyof ProfileDetails, string | undefined> = {
    name: str(data["name"]),
    handle: str(data["handle"])?.replace(/^@/, ""),
    bio: str(data["bio"]),
    city: str(data["city"]),
    birthDate: birthdayToDate(data["birthday"]),
    photoURL: str(data["photoURL"]),
  };
  return Object.fromEntries(
    Object.entries(mapped).filter(([, value]) => value !== undefined),
  ) as Partial<ProfileDetails>;
}

/** Map profile form values to Firestore fields. An empty birthday removes the field. */
export function toFirestoreUser(
  details: ProfileDetails,
  birthdayFormat: BirthdayFormat = "string",
) {
  const birthDate = details.birthDate?.trim();
  return {
    name: details.name.trim(),
    handle: details.handle.trim().replace(/^@/, ""),
    bio: details.bio.trim(),
    city: details.city.trim(),
    photoURL: details.photoURL?.trim() ?? "",
    birthday: !birthDate
      ? deleteField()
      : birthdayFormat === "timestamp"
        ? Timestamp.fromDate(new Date(`${birthDate}T00:00:00Z`))
        : birthDate,
  };
}

export interface LoadedUserProfile {
  exists: boolean;
  details: Partial<ProfileDetails>;
  birthdayFormat: BirthdayFormat;
}

export async function loadUserProfile(uid: string): Promise<LoadedUserProfile | null> {
  if (!db) return null;
  const snapshot = await getDoc(doc(db, USERS_COLLECTION, uid));
  const data = snapshot.data() ?? {};
  return {
    exists: snapshot.exists(),
    details: fromFirestoreUser(data),
    birthdayFormat: data["birthday"] instanceof Timestamp ? "timestamp" : "string",
  };
}

/** Saves only the profile image (private and public copies), leaving every other field as it is. */
export async function saveUserPhoto(uid: string, photoURL: string) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  const batch = writeBatch(db);
  const photo = { photoURL: photoURL.trim() };
  batch.set(doc(db, USERS_COLLECTION, uid), photo, { merge: true });
  batch.set(doc(db, PUBLIC_PROFILES_COLLECTION, uid), photo, { merge: true });
  await batch.commit();
}

/**
 * Merge-write so any other fields already on the users document are kept, and refresh
 * the public copy in the same batch so the two never disagree.
 */
export async function saveUserProfile(
  uid: string,
  details: ProfileDetails,
  birthdayFormat: BirthdayFormat,
) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  const batch = writeBatch(db);
  batch.set(doc(db, USERS_COLLECTION, uid), toFirestoreUser(details, birthdayFormat), {
    merge: true,
  });
  batch.set(doc(db, PUBLIC_PROFILES_COLLECTION, uid), toPublicProfile(details));
  await batch.commit();
}

/**
 * Public profile: the fields any signed-in person may read, mirrored from the owner's
 * private `users` document (which keeps birthday, city and anything else private).
 * Only the owner can write their own document; see firestore.rules.
 */
export const PUBLIC_PROFILES_COLLECTION = "publicProfiles";

export interface PublicProfile {
  uid: string;
  name: string;
  handle: string;
  bio: string;
  photoURL: string;
}

type PublicFields = Pick<ProfileDetails, "name" | "handle" | "bio" | "photoURL">;

export function toPublicProfile(details: Partial<PublicFields>) {
  return {
    name: details.name?.trim() ?? "",
    handle: details.handle?.trim().replace(/^@/, "") ?? "",
    bio: details.bio?.trim() ?? "",
    photoURL: details.photoURL?.trim() ?? "",
  };
}

export function fromPublicProfile(uid: string, data: Record<string, unknown>): PublicProfile {
  return {
    uid,
    name: str(data["name"]) ?? "",
    handle: str(data["handle"])?.replace(/^@/, "") ?? "",
    bio: str(data["bio"]) ?? "",
    photoURL: str(data["photoURL"]) ?? "",
  };
}

/** Publishes the owner's public fields; the rules refuse a write to anyone else's document. */
export async function savePublicProfile(uid: string, details: Partial<PublicFields>) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  await setDoc(doc(db, PUBLIC_PROFILES_COLLECTION, uid), toPublicProfile(details));
}

export function subscribePublicProfile(
  uid: string,
  onChange: (profile: PublicProfile | null) => void,
  onError: (error: Error) => void,
) {
  if (!db) {
    onChange(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, PUBLIC_PROFILES_COLLECTION, uid),
    (snapshot) => onChange(snapshot.exists() ? fromPublicProfile(uid, snapshot.data()) : null),
    onError,
  );
}

export async function listPublicProfiles(max = 200): Promise<PublicProfile[]> {
  if (!db) return [];
  const snapshot = await getDocs(query(collection(db, PUBLIC_PROFILES_COLLECTION), limit(max)));
  return snapshot.docs.map((d) => fromPublicProfile(d.id, d.data()));
}

export async function loadPublicProfile(uid: string): Promise<PublicProfile | null> {
  if (!db) return null;
  const snapshot = await getDoc(doc(db, PUBLIC_PROFILES_COLLECTION, uid));
  return snapshot.exists() ? fromPublicProfile(uid, snapshot.data()) : null;
}
