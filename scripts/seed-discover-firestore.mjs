/**
 * Seed / align Discover collections on Firestore (Admin SDK).
 *
 * Usage:
 *   set GOOGLE_APPLICATION_CREDENTIALS=path\to\serviceAccount.json
 *   npm run seed:discover
 *
 * Or: FIREBASE_SERVICE_ACCOUNT_PATH=... npm run seed:discover
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, GeoPoint, getFirestore, Timestamp } from "firebase-admin/firestore";

import { checkIns, restaurants, users } from "./discover-seed-data.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectId = process.env.VITE_FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "yappas-bab9c";

function loadCredential() {
  const path =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ??
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    "";
  if (!path) return null;
  const raw = readFileSync(resolve(path), "utf8");
  return cert(JSON.parse(raw));
}

function toTimestamp(iso) {
  return Timestamp.fromDate(new Date(iso));
}

function restaurantDoc(r) {
  const { id: _id, location, lat, lng, ...rest } = r;
  const geo =
    location && typeof location.latitude === "number" && typeof location.longitude === "number"
      ? new GeoPoint(location.latitude, location.longitude)
      : typeof lat === "number" && typeof lng === "number"
        ? new GeoPoint(lat, lng)
        : undefined;
  return {
    ...rest,
    ...(geo ? { location: geo } : {}),
  };
}

function userDoc(u) {
  const { id: _id, ...rest } = u;
  return rest;
}

function checkInDoc(c) {
  const { id: _id, createdAt, visitDate, comments, ...rest } = c;
  return {
    ...rest,
    createdAt: toTimestamp(createdAt),
    visitDate: toTimestamp(visitDate),
    comments: (comments ?? []).map((cm) => ({
      ...cm,
      createdAt: toTimestamp(cm.createdAt),
    })),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

async function main() {
  const credential = loadCredential();
  if (!getApps().length) {
    if (credential) {
      initializeApp({ credential, projectId });
    } else {
      // Application Default Credentials (gcloud auth application-default login)
      initializeApp({ projectId });
    }
  }

  const db = getFirestore();
  const batchSize = 400;
  let batch = db.batch();
  let ops = 0;

  async function commitIfNeeded(force = false) {
    if (ops === 0) return;
    if (!force && ops < batchSize) return;
    await batch.commit();
    batch = db.batch();
    ops = 0;
  }

  console.log(`Seeding project ${projectId}…`);

  for (const restaurant of restaurants) {
    batch.set(db.collection("restaurants").doc(restaurant.id), restaurantDoc(restaurant), { merge: true });
    ops += 1;
    await commitIfNeeded();
  }
  console.log(`  restaurants: ${restaurants.length} upserted`);

  for (const user of users) {
    batch.set(db.collection("users").doc(user.id), userDoc(user), { merge: true });
    ops += 1;
    await commitIfNeeded();
  }
  console.log(`  users: ${users.length} upserted`);

  const restaurantIds = new Set(restaurants.map((r) => r.id));
  for (const checkIn of checkIns) {
    if (!restaurantIds.has(checkIn.restaurantId)) {
      console.warn(`  skip check-in ${checkIn.id}: unknown restaurantId ${checkIn.restaurantId}`);
      continue;
    }
    batch.set(db.collection("checkIns").doc(checkIn.id), checkInDoc(checkIn), { merge: true });
    ops += 1;
    await commitIfNeeded();
  }
  console.log(`  checkIns: ${checkIns.length} upserted`);

  await commitIfNeeded(true);

  // Align orphan live check-ins that point at missing restaurants
  const liveCheckIns = await db.collection("checkIns").get();
  let orphans = 0;
  for (const snap of liveCheckIns.docs) {
    const restaurantId = snap.get("restaurantId");
    if (typeof restaurantId === "string" && !restaurantIds.has(restaurantId)) {
      orphans += 1;
      console.warn(`  orphan check-in ${snap.id} → restaurantId=${restaurantId}`);
    }
  }
  if (orphans === 0) console.log("  no orphan checkIns (all restaurantIds resolve)");
  else console.warn(`  ${orphans} orphan checkIn(s) still need manual remapping`);

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  console.error(`
Seed failed. Provide Admin credentials, then retry:

  # Option A — service account JSON
  set FIREBASE_SERVICE_ACCOUNT_PATH=C:\\path\\to\\serviceAccount.json
  npm run seed:discover

  # Option B — gcloud ADC
  gcloud auth application-default login
  gcloud config set project ${projectId}
  npm run seed:discover
`);
  process.exit(1);
});
