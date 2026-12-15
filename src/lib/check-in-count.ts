import { collection, getCountFromServer, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

import { db } from "@/lib/firebase";

/** Firestore collection of check-ins; each document's `userId` is the Firebase uid of its author. */
export const CHECK_INS_COLLECTION = "checkIns";

export async function countCheckIns(uid: string): Promise<number> {
  if (!db) return 0;
  const snapshot = await getCountFromServer(
    query(collection(db, CHECK_INS_COLLECTION), where("userId", "==", uid)),
  );
  return snapshot.data().count;
}

/**
 * Number of check-ins in Firestore for a Firebase uid. Uses a server-side count, so the
 * documents themselves are never downloaded. `null` while loading, on error, or without a uid.
 */
export function useCheckInCount(uid: string | null): number | null {
  const [result, setResult] = useState<{ uid: string; count: number } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    countCheckIns(uid)
      .then((count) => {
        if (!cancelled) setResult({ uid, count });
      })
      .catch((error: unknown) => console.error("Couldn't count check-ins", error));
    return () => {
      cancelled = true;
    };
  }, [uid]);
  return uid && result?.uid === uid ? result.count : null;
}
