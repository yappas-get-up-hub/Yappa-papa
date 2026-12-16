import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from "firebase/storage";
import { useEffect, useState } from "react";

import { CHECK_INS_COLLECTION } from "@/lib/check-in-count";
import { db, storage } from "@/lib/firebase";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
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
 *   visitDate           → Timestamp of when the check-in was posted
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

/** Stores the check-in moment; falls back to now when the value can't be parsed. */
export function visitDateTimestamp(visitDate?: string): Timestamp {
  if (visitDate) {
    const parsed = new Date(visitDate);
    if (!Number.isNaN(parsed.getTime())) return Timestamp.fromDate(parsed);
  }
  return Timestamp.fromDate(new Date());
}

export function toFirestoreCheckIn(
  userId: string,
  input: Omit<NewCheckInInput, "photos" | "visitDate" | "aspects">,
  details: Partial<AspectRatings>,
  photos: string[],
  visitDate?: string,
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
  visitDate?: string,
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

/** Deletes a check-in the signed-in user owns, then best-effort clears its Storage photos. */
export async function deleteCheckIn(uid: string, checkInId: string) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  await deleteDoc(doc(db, CHECK_INS_COLLECTION, checkInId));
  if (!storage) return;
  try {
    const folder = await listAll(ref(storage, `checkIns/${uid}/${checkInId}`));
    await Promise.all(folder.items.map((item) => deleteObject(item)));
  } catch (error: unknown) {
    console.error("Couldn't clear check-in photos", error);
  }
}

export interface CheckInEditInput {
  review: string;
  /** Existing download URLs to keep, in order. */
  keepPhotos: string[];
  /** New image files to append after kept photos. */
  addFiles: File[];
  /** Existing download URLs removed from the post (best-effort Storage cleanup). */
  removedPhotos: string[];
}

/**
 * Updates only review + photos for a check-in the signed-in user owns.
 * Uploads new files, writes the doc, then best-effort deletes removed Storage objects.
 */
export async function updateCheckIn(uid: string, checkInId: string, edit: CheckInEditInput) {
  if (!db) throw new Error("Firebase isn't configured for this environment.");
  const review = edit.review.trim().slice(0, 500);
  const keep = edit.keepPhotos
    .map((url) => url.trim())
    .filter(Boolean)
    .slice(0, MAX_CHECK_IN_PHOTOS);
  const room = Math.max(0, MAX_CHECK_IN_PHOTOS - keep.length);
  const files = edit.addFiles
    .filter((file) => file.type.startsWith("image/") && file.size <= MAX_CHECK_IN_PHOTO_BYTES)
    .slice(0, room);

  let uploaded: string[] = [];
  if (files.length > 0) {
    if (!storage) throw new Error("Photo storage isn't configured for this environment.");
    const bucket = storage;
    const stamp = Date.now();
    uploaded = await Promise.all(
      files.map(async (file, index) => {
        const path = `checkIns/${uid}/${checkInId}/edit-${stamp}-${index + 1}.${photoExtension(file)}`;
        const result = await uploadBytes(ref(bucket, path), file, { contentType: file.type });
        return getDownloadURL(result.ref);
      }),
    );
  }

  const photos = [...keep, ...uploaded].slice(0, MAX_CHECK_IN_PHOTOS);
  if (photos.length === 0) throw new Error("Add at least one photo.");

  await updateDoc(doc(db, CHECK_INS_COLLECTION, checkInId), { review, photos });

  if (storage && edit.removedPhotos.length > 0) {
    await Promise.all(
      edit.removedPhotos.map(async (url) => {
        const path = storagePathFromDownloadUrl(url);
        if (!path) return;
        try {
          await deleteObject(ref(storage!, path));
        } catch (error: unknown) {
          console.error("Couldn't remove old check-in photo", error);
        }
      }),
    );
  }

  return { review, photos };
}

/** `.../o/checkIns%2Fuid%2Fid%2F1.jpg?alt=media` → `checkIns/uid/id/1.jpg` */
function storagePathFromDownloadUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const marker = "/o/";
    const at = parsed.pathname.indexOf(marker);
    if (at < 0) return null;
    const encoded = parsed.pathname.slice(at + marker.length);
    if (!encoded) return null;
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

/** What the check-in page hands to the store's postCheckIn. */
export interface CheckInDraft {
  restaurantId: string;
  rating: number;
  /** 0 = not rated. */
  aspects: AspectRatings;
  review: string;
  dishes: string[];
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
  let photos = strings(data["photos"]).map(resolveRestaurantImage);
  // HQ birthday posts always show the bundled cover when Firestore has no photo list.
  if (photos.length === 0 && (restaurantId === "yappashq" || id.startsWith("yappashq_"))) {
    photos = [resolveRestaurantImage("yappas-hq")];
  }
  return {
    id,
    userId: storeUserId,
    restaurantId,
    createdAt,
    visitDate: toIso(data["visitDate"], createdAt),
    photos,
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

/** Firestore `in` queries accept at most 30 values. */
const FIRESTORE_IN_LIMIT = 30;

function chunkIds(ids: readonly string[], size = FIRESTORE_IN_LIMIT): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  return chunks;
}

/**
 * Live check-ins for many Firebase uids (e.g. people you follow).
 * Keeps each author's auth uid on `userId`. Null while the first snapshot loads.
 */
export function useCheckInsForUsers(uids: readonly string[]): CheckIn[] | null {
  const key = [...uids].filter(Boolean).sort().join(",");
  const [state, setState] = useState<{ key: string; byChunk: Record<string, CheckIn[]> }>({
    key: "",
    byChunk: {},
  });

  useEffect(() => {
    const firestore = db;
    const ids = key ? key.split(",") : [];
    if (!firestore || ids.length === 0) {
      setState({ key, byChunk: {} });
      return;
    }

    setState({ key, byChunk: {} });
    const chunks = chunkIds(ids);
    const unsubs = chunks.map((chunk) => {
      const chunkKey = chunk.join(",");
      return onSnapshot(
        query(collection(firestore, CHECK_INS_COLLECTION), where("userId", "in", chunk)),
        (snapshot) => {
          const checkIns = snapshot.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const owner = typeof data["userId"] === "string" ? data["userId"] : "";
              if (!owner) return null;
              return fromFirestoreCheckIn(d.id, data, owner);
            })
            .filter((c): c is CheckIn => c !== null);
          setState((prev) => {
            if (prev.key !== key) return prev;
            return { key, byChunk: { ...prev.byChunk, [chunkKey]: checkIns } };
          });
        },
        (error) => {
          console.error("Couldn't load following check-ins", error);
          setState((prev) => {
            if (prev.key !== key) return prev;
            return { key, byChunk: { ...prev.byChunk, [chunkKey]: [] } };
          });
        },
      );
    });

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [key]);

  if (state.key !== key) return null;
  if (!key) return [];
  const chunks = chunkIds(key.split(","));
  if (chunks.some((chunk) => state.byChunk[chunk.join(",")] === undefined)) return null;
  return chunks.flatMap((chunk) => state.byChunk[chunk.join(",")] ?? []);
}

/**
 * Live check-ins for one restaurant from Firestore (newest visit first).
 * Keeps the Firebase uid on `userId` so the restaurant page can match the signed-in account.
 */
export function useRestaurantCheckIns(restaurantId: string | null): CheckIn[] | null {
  const [result, setResult] = useState<{ restaurantId: string; checkIns: CheckIn[] } | null>(null);
  useEffect(() => {
    const firestore = db;
    if (!restaurantId || !firestore) return;
    return onSnapshot(
      query(collection(firestore, CHECK_INS_COLLECTION), where("restaurantId", "==", restaurantId)),
      (snapshot) =>
        setResult({
          restaurantId,
          checkIns: snapshot.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              const owner = typeof data["userId"] === "string" ? data["userId"] : "";
              if (!owner) return null;
              return fromFirestoreCheckIn(d.id, data, owner);
            })
            .filter((c): c is CheckIn => c !== null)
            .sort((a, b) => b.visitDate.localeCompare(a.visitDate)),
        }),
      (error) => {
        console.error("Couldn't load restaurant check-ins", error);
        setResult({ restaurantId, checkIns: [] });
      },
    );
  }, [restaurantId]);
  return restaurantId && result?.restaurantId === restaurantId ? result.checkIns : null;
}
