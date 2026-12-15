import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/lib/auth";
import { backfillRestaurantCoversOnce } from "@/lib/backfill-restaurant-covers";
import { fetchDiscoverData, type DiscoverData } from "@/lib/discover-data";
import { db, isFirebaseConfigured } from "@/lib/firebase";

type DiscoverStatus = "loading" | "ready" | "error";

export interface DiscoverQuery {
  status: DiscoverStatus;
  error: string | null;
  data: DiscoverData | null;
  /** Profile used for friend counts / “(you)” — matched by Auth uid. */
  viewer: DiscoverData["users"][number] | null;
  /** Re-fetch restaurants + check-ins (e.g. after deleting a visit). */
  reload: () => void;
}

const empty: DiscoverData = { restaurants: [], checkIns: [], users: [] };

export function useDiscoverData(): DiscoverQuery {
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<DiscoverStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DiscoverData | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (authLoading) return;

    if (!isFirebaseConfigured || !db) {
      setStatus("error");
      setError("Firebase isn’t configured for this environment yet.");
      setData(empty);
      return;
    }

    if (!user) {
      setStatus("error");
      setError("Sign in to explore check-ins on the map.");
      setData(empty);
      return;
    }

    let cancelled = false;
    setStatus("loading");
    setError(null);

    void (async () => {
      try {
        // Fill Search Box venue descriptions/covers before the first Discover paint when possible.
        await backfillRestaurantCoversOnce().catch((error: unknown) => {
          console.error("Couldn't backfill Mapbox restaurant metadata", error);
        });
        if (cancelled) return;
        const next = await fetchDiscoverData(db, user.uid);
        if (cancelled) return;
        setData(next);
        setStatus("ready");
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          typeof err === "object" && err && "code" in err && String(err.code) === "permission-denied"
            ? "Firestore blocked this read. Check that you’re signed in and Discover collections allow authenticated reads."
            : err instanceof Error
              ? err.message
              : "Could not load Discover data from Firestore.";
        setError(message);
        setData(empty);
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, reloadKey]);

  const viewer =
    data?.users.find((person) => person.firestoreId === user?.uid) ??
    data?.users.find((person) => person.id === user?.uid) ??
    null;

  return { status, error, data, viewer, reload };
}
