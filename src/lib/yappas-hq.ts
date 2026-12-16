import {
  doc,
  GeoPoint,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

import { CHECK_INS_COLLECTION } from "@/lib/check-in-count";
import { fromFirestoreCheckIn } from "@/lib/check-ins";
import { db } from "@/lib/firebase";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import {
  RESTAURANTS_COLLECTION,
  restaurantFromFirestore,
} from "@/lib/top-restaurants";
import type { CheckIn, Restaurant } from "@/lib/types";

/** Stable Firestore id for Yappas HQ (not Mapbox — our home place). */
export const YAPPAS_HQ_RESTAURANT_ID = "yappashq";

export const YAPPAS_HQ_COVER_KEY = "yappas-hq";

const HQ = {
  name: "Yappas Headquarters",
  cuisine: ["Celebration"],
  city: "Merrifield",
  state: "VA",
  priceLevel: 1 as const,
  coverPhoto: YAPPAS_HQ_COVER_KEY,
  description: "Home base. Birthdays, cake, and the occasional Maradona impression.",
  address: "Merrifield, VA",
  placeFormatted: "Merrifield, VA",
  location: { lat: 38.8734, lng: -77.2269 },
  review: "Birthday at HQ. Strawberry cake, good company, shakas all around. Perfect night.",
  dishes: ["Strawberry birthday cake"],
};

export function yappasHqCheckInId(uid: string) {
  return `yappashq_${uid}`;
}

/** Restaurant payload matching firestore.rules manual create. */
export function yappasHqRestaurantFields(createdBy: string) {
  return {
    name: HQ.name,
    cuisine: HQ.cuisine,
    city: HQ.city,
    state: HQ.state,
    priceLevel: HQ.priceLevel,
    coverPhoto: HQ.coverPhoto,
    description: HQ.description,
    address: HQ.address,
    placeFormatted: HQ.placeFormatted,
    location: new GeoPoint(HQ.location.lat, HQ.location.lng),
    source: "manual" as const,
    createdBy,
  };
}

/**
 * Ensures Yappas HQ exists in Firestore and that this user has a real HQ check-in
 * (the birthday post that used to live only in mock data).
 */
export async function ensureYappasHqCheckIn(
  uid: string,
  storeUserId: string,
): Promise<{ restaurant: Restaurant; checkIn: CheckIn; createdCheckIn: boolean }> {
  if (!db) throw new Error("Firebase isn't configured for this environment.");

  const restaurantRef = doc(db, RESTAURANTS_COLLECTION, YAPPAS_HQ_RESTAURANT_ID);
  const restaurantSnap = await getDoc(restaurantRef);
  if (!restaurantSnap.exists()) {
    await setDoc(restaurantRef, {
      ...yappasHqRestaurantFields(uid),
      createdAt: serverTimestamp(),
    });
  }
  const restaurant = restaurantFromFirestore(
    YAPPAS_HQ_RESTAURANT_ID,
    (restaurantSnap.exists()
      ? restaurantSnap.data()
      : yappasHqRestaurantFields(uid)) as Record<string, unknown>,
  );
  // restaurantFromFirestore already resolves keys; keep an explicit HQ fallback.
  if (!restaurant.image) {
    restaurant.image = resolveRestaurantImage(YAPPAS_HQ_COVER_KEY);
  }

  const checkInRef = doc(db, CHECK_INS_COLLECTION, yappasHqCheckInId(uid));
  const existing = await getDoc(checkInRef);
  if (existing.exists()) {
    const checkIn = fromFirestoreCheckIn(existing.id, existing.data() as Record<string, unknown>, storeUserId);
    if (!checkIn) throw new Error("Couldn't read the Yappas HQ check-in.");
    return {
      restaurant,
      checkIn: {
        ...checkIn,
        photos: checkIn.photos.map(resolveRestaurantImage),
      },
      createdCheckIn: false,
    };
  }

  // Visit day aligned with the old mock birthday post clock (2026-11-07).
  const visitDate = Timestamp.fromDate(new Date("2026-11-07T12:00:00Z"));
  const payload = {
    userId: uid,
    restaurantId: YAPPAS_HQ_RESTAURANT_ID,
    photos: [YAPPAS_HQ_COVER_KEY],
    rating: 5,
    food: 5,
    service: 5,
    atmosphere: 5,
    value: 5,
    review: HQ.review,
    dishes: HQ.dishes,
    visitDate,
    createdAt: serverTimestamp(),
  };
  await setDoc(checkInRef, payload);

  const checkIn = fromFirestoreCheckIn(
    checkInRef.id,
    { ...payload, createdAt: new Date().toISOString() },
    storeUserId,
  )!;
  return {
    restaurant,
    checkIn: {
      ...checkIn,
      photos: checkIn.photos.map(resolveRestaurantImage),
    },
    createdCheckIn: true,
  };
}
