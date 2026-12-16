import { collection, getDocs, query, where, type Firestore } from "firebase/firestore";

import { fromFirestoreCheckIn } from "@/lib/check-ins";
import { CHECK_INS_COLLECTION } from "@/lib/check-in-count";
import { FOLLOWS_COLLECTION } from "@/lib/follows";
import { resolveRestaurantImage } from "@/lib/restaurant-images";
import { RESTAURANTS_COLLECTION, restaurantFromFirestore } from "@/lib/top-restaurants";
import type { CheckIn, Restaurant, User } from "@/lib/types";
import { listPublicProfiles } from "@/lib/user-profile";
import { publicProfileUser } from "@/lib/use-public-profile";

export interface DiscoverData {
  restaurants: Restaurant[];
  checkIns: CheckIn[];
  users: User[];
}

/**
 * Read-only Discover payload under the stricter Firestore rules:
 * restaurants + checkIns (signed-in read), publicProfiles for people,
 * and the viewer's follows for friend counts. No client writes / seeding.
 */
export async function fetchDiscoverData(db: Firestore, authUid: string): Promise<DiscoverData> {
  const [restaurantsSnap, checkInsSnap, profiles, followingSnap] = await Promise.all([
    getDocs(collection(db, RESTAURANTS_COLLECTION)),
    getDocs(collection(db, CHECK_INS_COLLECTION)),
    listPublicProfiles(),
    getDocs(query(collection(db, FOLLOWS_COLLECTION), where("followerId", "==", authUid))),
  ]);

  const restaurants = restaurantsSnap.docs.map((snap) => {
    const restaurant = restaurantFromFirestore(snap.id, snap.data());
    return { ...restaurant, image: resolveRestaurantImage(restaurant.image) };
  });

  const checkIns = checkInsSnap.docs
    .map((snap) => {
      const data = snap.data() as Record<string, unknown>;
      const userId = typeof data["userId"] === "string" ? data["userId"] : "";
      if (!userId) return null;
      const mapped = fromFirestoreCheckIn(snap.id, data, userId);
      if (!mapped) return null;
      return {
        ...mapped,
        photos: mapped.photos.map(resolveRestaurantImage),
      };
    })
    .filter((checkIn): checkIn is CheckIn => checkIn !== null);

  const usersByUid = new Map(profiles.map((profile) => [profile.uid, publicProfileUser(profile)]));
  for (const checkIn of checkIns) {
    if (!usersByUid.has(checkIn.userId)) {
      usersByUid.set(
        checkIn.userId,
        publicProfileUser({
          uid: checkIn.userId,
          name: "",
          handle: "",
          bio: "",
          photoURL: "",
        }),
      );
    }
  }

  const followingIds = followingSnap.docs
    .map((snap) => snap.data()["followingId"])
    .filter((id): id is string => typeof id === "string");

  const viewer = usersByUid.get(authUid);
  if (viewer) {
    viewer.following = followingIds;
  } else {
    usersByUid.set(authUid, {
      ...publicProfileUser({
        uid: authUid,
        name: "You",
        handle: "",
        bio: "",
        photoURL: "",
      }),
      following: followingIds,
    });
  }

  return {
    restaurants,
    checkIns,
    users: [...usersByUid.values()],
  };
}
