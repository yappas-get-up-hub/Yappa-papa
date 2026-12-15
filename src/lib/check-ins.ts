import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { useEffect, useState } from "react";

import { CHECK_INS_COLLECTION } from "@/lib/check-in-count";
import { db, storage } from "@/lib/firebase";
import type { NewCheckInInput } from "@/lib/store-reducer";
import type { AspectKey, AspectRatings, CheckIn } from "@/lib/types";

export const MAX_CHECK_IN_PHOTOS = 10;
export const MAX_CHECK_IN_PHOTO_BYTES = 10 * 1024 * 1024;

/**
 * Check-in page → Firestore checkIns field:
 *   Restaurant          → restaurantId (an id from the restaurants collection)
 *   Photos              → photos (Firebase Storage download links, cover first)
 *   Overall rating      → rating (0.5–5)
 *   The details         → food, service, atmosphere, value (1–5; left out when not rated)
 *   Your review         → review
 *   What you ordered    → dishes
 *   When                → visitDate (Timestamp, noon UTC on the chosen day)
 *   the poster          → userId (Firebase Auth uid)
 *   plus createdAt (server time).
 */
export interface CheckInFields {
  userId: string;
  restaurantId: string;
  photos: string[];
  rating: number;
  review: string;
  dishes: string[];
  visitDate: Timestamp;
  food?: number;
  service?: number;
  atmosphere?: number;
  value?: number;
}

/** `visitDate` is YYYY-MM-DD from the date input; stored at noon UTC so it reads as the same day everywhere. */
export function visitDateTimestamp(visitDate: string): Timestamp {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(visitDate)
    ? visitDate
    : new Date().toISOString().slice(0, 10);
  return Timestamp.fromDate(new Date(`${day}T12:00:00Z`));
}

export function toFirestoreCheckIn(
  userId: string,
  input: Omit<NewCheckInInput, "photos" | "visitDate" | "aspects">,
  details: Partial<AspectRatings>,
  photos: string[],
  visitDate: string,
): CheckInFields {
  const rated = Object.fromEntries(
    (["food", "service", "atmosphere", "value"] as const)
      .filter((key) => (details[key] ?? 0) >= 1)
      .map((key) => [key, details[key]]),
  ) as Partial<AspectRatings>;
  return {
    userId,
    restaurantId: input.restaurantId,
    photos,
    rating: Math.min(5, Math.max(0.5, input.rating)),
    review: input.review.trim().slice(0, 500),
    dishes: input.dishes
      .map((d) => d.trim())
      .filter(Boolean)
      .slice(0, 30),
    visitDate: visitDateTimestamp(visitDate),
    ...rated,
  };
}

function photoExtension(file: File) {
  const fromType = file.type.split("/")[1]?.replace("jpeg", "jpg");
  return fromType && /^[a-z0-9]+$/.test(fromType) ? fromType : "jpg";
}

/** Uploads to checkIns/{uid}/{checkInId}/ in Firebase Storage and returns the download links in order. */
async function uploadPhotos(uid: string, checkInId: string, files: File[]) {
  if (files.length === 0) return [];
  if (!storage) throw new Error("Photo storage isn't configured for this environment.");
  const bucket = storage;
  return Promise.all(
    files.map(async (file, index) => {
      const path = `checkIns/${uid}/${checkInId}/${index + 1}.${photoExtension(file)}`;
      const uploaded = await uploadBytes(ref(bucket, path), file, { contentType: file.type });
      return getDownloadURL(uploaded.ref);
    }),
  );
}

/** Uploads the photos, then writes the check-in document. Returns its id and the photo links. */
export async function saveCheckIn(
  uid: string,
  input: Omit<NewCheckInInput, "photos" | "visitDate" | "aspects">,
  details: Partial<AspectRatings>,
  files: File[],
  visitDate: string,
) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  const checkInRef = doc(collection(db, CHECK_INS_COLLECTION));
  const photos = await uploadPhotos(uid, checkInRef.id, files.slice(0, MAX_CHECK_IN_PHOTOS));
  await setDoc(checkInRef, {
    ...toFirestoreCheckIn(uid, input, details, photos, visitDate),
    createdAt: serverTimestamp(),
  });
  return { id: checkInRef.id, photos };
}

/** What the check-in page hands to the store's postCheckIn. */
export interface CheckInDraft {
  restaurantId: string;
  rating: number;
  /** 0 = not rated. */
  aspects: AspectRatings;
  review: string;
  dishes: string[];
  /** YYYY-MM-DD from the date input. */
  visitDate: string;
  /** The picked image files, cover first. */
  files: File[];
  /** Local preview links for the same files, used only when not signed in. */
  previews: string[];
}

const toIso = (value: unknown, fallback: string) =>
  value instanceof Timestamp
    ? value.toDate().toISOString()
    : typeof value === "string" && !Number.isNaN(Date.parse(value))
      ? new Date(value).toISOString()
      : fallback;

const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/** Maps a Firestore checkIns document to the app's CheckIn, owned by the given store user id. */
export function fromFirestoreCheckIn(
  id: string,
  data: Record<string, unknown>,
  storeUserId: string,
): CheckIn | null {
  const restaurantId = data["restaurantId"];
  if (typeof restaurantId !== "string") return null;
  const rawRating = typeof data["rating"] === "number" ? data["rating"] : 0;
  const rating = Math.min(5, Math.max(0.5, rawRating || 0.5));
  const detail = (key: AspectKey) => {
    const value = data[key];
    return typeof value === "number" && value >= 1 && value <= 5 ? value : Math.round(rating);
  };
  const createdAt = toIso(data["createdAt"], new Date(0).toISOString());
  return {
    id,
    userId: storeUserId,
    restaurantId,
    createdAt,
    visitDate: toIso(data["visitDate"], createdAt),
    photos: strings(data["photos"]),
    rating,
    aspects: {
      food: detail("food"),
      service: detail("service"),
      atmosphere: detail("atmosphere"),
      value: detail("value"),
    },
    review: typeof data["review"] === "string" ? data["review"] : "",
    dishes: strings(data["dishes"]),
    likes: [],
    comments: [],
  };
}

/** Live list of a person's Firestore check-ins (newest visit first), or null while loading. */
export function useUserCheckIns(uid: string | null, storeUserId: string): CheckIn[] | null {
  const [result, setResult] = useState<{ uid: string; checkIns: CheckIn[] } | null>(null);
  useEffect(() => {
    const firestore = db;
    if (!uid || !firestore) return;
    return onSnapshot(
      query(collection(firestore, CHECK_INS_COLLECTION), where("userId", "==", uid)),
      (snapshot) =>
        setResult({
          uid,
          checkIns: snapshot.docs
            .map((d) => fromFirestoreCheckIn(d.id, d.data(), storeUserId))
            .filter((c): c is CheckIn => c !== null)
            .sort((a, b) => b.visitDate.localeCompare(a.visitDate)),
        }),
      (error) => {
        console.error("Couldn't load check-ins", error);
        setResult({ uid, checkIns: [] });
      },
    );
  }, [uid, storeUserId]);
  return uid && result?.uid === uid ? result.checkIns : null;
}
