/**
 * Backfill restaurant coverPhoto from Mapbox venue photos (+ About text when missing).
 * Also clears leftover Mapbox static-map placeholders.
 *
 * Usage:
 *   npm run backfill:mapbox-meta
 *
 * Auth (first match wins):
 *   FIREBASE_SERVICE_ACCOUNT_PATH / GOOGLE_APPLICATION_CREDENTIALS (Admin SDK)
 *   Firebase CLI login access token (Firestore REST)
 */
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const projectId = process.env.VITE_FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "yappas-bab9c";
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

function loadEnvFile() {
  const path = resolve(process.cwd(), ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function mapboxToken() {
  const token =
    process.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() ||
    process.env.VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN?.trim() ||
    "";
  return token.startsWith("pk.") ? token : "";
}

function isSearchBoxRestaurant(id, data) {
  if (data.source === "mapbox") return true;
  if (typeof data.mapboxId === "string" && data.mapboxId.trim()) return true;
  return id.startsWith("mb_");
}

function mapboxIdFromDoc(id, data) {
  if (typeof data.mapboxId === "string" && data.mapboxId.trim()) return data.mapboxId.trim();
  if (id.startsWith("mb_") && id.length > 3) return id.slice(3);
  return null;
}

function isMapboxStaticCover(url) {
  const value = typeof url === "string" ? url.trim() : "";
  return value.includes("api.mapbox.com/styles/") && value.includes("/static/");
}

function needsCover(data) {
  if (typeof data.coverPhoto !== "string" || !data.coverPhoto.trim()) return true;
  return isMapboxStaticCover(data.coverPhoto);
}

function needsDescription(data) {
  return typeof data.description !== "string" || !data.description.trim();
}

function httpsUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.startsWith("https://") ? trimmed.slice(0, 2048) : "";
}

/** Venue photo from Mapbox metadata (`primary_photo` or `photos[]`). */
function coverFromMetadata(metadata) {
  const primary = httpsUrl(metadata?.primary_photo);
  if (primary) return primary;
  if (!Array.isArray(metadata?.photos)) return "";
  for (const entry of metadata.photos) {
    if (typeof entry === "string") {
      const url = httpsUrl(entry);
      if (url) return url;
      continue;
    }
    if (entry && typeof entry === "object") {
      const url = httpsUrl(entry.url) || httpsUrl(entry.thumbnail_url) || httpsUrl(entry.image);
      if (url) return url;
    }
  }
  return "";
}

function metaFromFeature(feature) {
  const properties = feature?.properties ?? {};
  const metadata = properties.metadata ?? {};
  const description =
    typeof metadata.detailed_description === "string"
      ? metadata.detailed_description.trim().slice(0, 500)
      : "";
  return { description, coverPhoto: coverFromMetadata(metadata) };
}

async function fetchVenueMeta(mapboxId, token) {
  const params = new URLSearchParams({
    access_token: token,
    language: "en",
    attribute_sets: "basic,photos,venue",
  });

  // Prefer Details API; fall back to Search Box retrieve (Details is private preview).
  const detailsUrl = `https://api.mapbox.com/search/details/v1/retrieve/${encodeURIComponent(mapboxId)}?${params}`;
  const detailsResponse = await fetch(detailsUrl);
  if (detailsResponse.ok) {
    const body = await detailsResponse.json();
    const feature = body.features?.[0] ?? body.feature ?? body;
    return metaFromFeature(feature);
  }

  if (detailsResponse.status !== 404 && detailsResponse.status !== 403) {
    throw new Error(`Details ${detailsResponse.status}`);
  }

  const session = crypto.randomUUID();
  const searchParams = new URLSearchParams({
    access_token: token,
    session_token: session,
    language: "en",
    attribute_sets: "photos,venue",
  });
  const searchResponse = await fetch(
    `https://api.mapbox.com/search/searchbox/v1/retrieve/${encodeURIComponent(mapboxId)}?${searchParams}`,
  );
  if (!searchResponse.ok) {
    throw new Error(`Search Box retrieve ${searchResponse.status} (Details ${detailsResponse.status})`);
  }
  const body = await searchResponse.json();
  return metaFromFeature(body.features?.[0]);
}

function loadFirebaseCliAccessToken() {
  const configPath = resolve(homedir(), ".config/configstore/firebase-tools.json");
  if (!existsSync(configPath)) return null;
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const accessToken = config.tokens?.access_token;
  const expiresAt = Number(config.tokens?.expires_at ?? 0);
  if (typeof accessToken !== "string" || !accessToken) return null;
  // expires_at is ms; refresh buffer 60s
  if (expiresAt && Date.now() > expiresAt - 60_000) {
    throw new Error(
      "Firebase CLI access token expired. Run: npx firebase login --reauth",
    );
  }
  return accessToken;
}

function fromFirestoreValue(value) {
  if (value == null) return undefined;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("nullValue" in value) return null;
  if ("geoPointValue" in value) return value.geoPointValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("arrayValue" in value) {
    return (value.arrayValue.values ?? []).map(fromFirestoreValue);
  }
  if ("mapValue" in value) {
    const out = {};
    for (const [k, v] of Object.entries(value.mapValue.fields ?? {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function docFromRest(doc) {
  const name = doc.name ?? "";
  const id = name.split("/").pop();
  const data = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    data[k] = fromFirestoreValue(v);
  }
  return { id, data };
}

async function listRestaurantsRest(accessToken) {
  const docs = [];
  let pageToken = "";
  do {
    const url = new URL(`${FIRESTORE_BASE}/restaurants`);
    url.searchParams.set("pageSize", "300");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`List restaurants failed ${response.status}: ${text.slice(0, 300)}`);
    }
    const body = await response.json();
    for (const doc of body.documents ?? []) docs.push(docFromRest(doc));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return docs;
}

async function patchRestaurantRest(accessToken, id, patch) {
  const fields = {};
  const mask = [];
  for (const [key, value] of Object.entries(patch)) {
    fields[key] = { stringValue: value };
    mask.push(key);
  }
  const url = new URL(`${FIRESTORE_BASE}/restaurants/${encodeURIComponent(id)}`);
  for (const field of mask) url.searchParams.append("updateMask.fieldPaths", field);
  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Patch ${id} failed ${response.status}: ${text.slice(0, 300)}`);
  }
}

/**
 * Patch that matches firestore.rules restaurant update:
 * - coverPhoto only when empty or a static-map placeholder
 * - description only when empty
 */
function buildCoverPatch(data, meta) {
  const patch = {};
  const currentCover = typeof data.coverPhoto === "string" ? data.coverPhoto : "";

  if (needsDescription(data) && meta.description) {
    patch.description = meta.description;
  }

  if (needsCover(data)) {
    if (meta.coverPhoto) {
      patch.coverPhoto = meta.coverPhoto;
    } else if (isMapboxStaticCover(currentCover)) {
      patch.coverPhoto = "";
    }
  }

  return patch;
}

async function backfillDocs(docs, token, updateDoc) {
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  let alreadyOk = 0;

  for (const { id, data, name } of docs) {
    const mapboxId = mapboxIdFromDoc(id, data);
    if (!mapboxId) {
      if (isMapboxStaticCover(data.coverPhoto)) {
        try {
          await updateDoc(id, { coverPhoto: "" });
          updated += 1;
          console.log(`  cleared static cover ${id} (${name})`);
        } catch (error) {
          failed += 1;
          console.error(`  fail ${id}:`, error instanceof Error ? error.message : error);
        }
      } else {
        skipped += 1;
      }
      continue;
    }

    try {
      const meta = await fetchVenueMeta(mapboxId, token);
      const patch = buildCoverPatch(data, meta);
      if (Object.keys(patch).length === 0) {
        alreadyOk += 1;
        const reason = meta.coverPhoto
          ? "already has Mapbox cover"
          : "Mapbox has no venue photo";
        console.log(`  ok ${id} (${name}): ${reason}`);
        continue;
      }
      await updateDoc(id, patch);
      updated += 1;
      console.log(`  updated ${id} (${name}): ${Object.keys(patch).join(", ")}`);
    } catch (error) {
      failed += 1;
      console.error(`  fail ${id}:`, error instanceof Error ? error.message : error);
    }
  }

  console.log(
    `Done. updated=${updated} alreadyOk=${alreadyOk} skipped=${skipped} failed=${failed}`,
  );
}

async function runWithAdminSdk(token) {
  const path =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ??
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    "";
  if (!path || !existsSync(resolve(path))) return false;

  if (!getApps().length) {
    initializeApp({
      credential: cert(JSON.parse(readFileSync(resolve(path), "utf8"))),
      projectId,
    });
  }
  const db = getFirestore();
  const snapshot = await db.collection("restaurants").get();
  const docs = snapshot.docs
    .filter((snap) => snap.data().isActive !== false)
    .filter((snap) => isSearchBoxRestaurant(snap.id, snap.data()) || isMapboxStaticCover(snap.data().coverPhoto))
    .map((snap) => ({
      id: snap.id,
      data: snap.data(),
      name: String(snap.data().name ?? "?"),
    }));

  console.log(`Auth: service-account`);
  console.log(
    `Project ${projectId}: ${snapshot.size} restaurants, ${docs.length} place(s) to sync covers…`,
  );

  await backfillDocs(docs, token, async (id, patch) => {
    await db.collection("restaurants").doc(id).update(patch);
  });
  return true;
}

async function runWithFirebaseCliRest(token) {
  const accessToken = loadFirebaseCliAccessToken();
  if (!accessToken) return false;

  const restaurants = await listRestaurantsRest(accessToken);
  const docs = restaurants
    .filter(({ data }) => data.isActive !== false)
    .filter(({ id, data }) => isSearchBoxRestaurant(id, data) || isMapboxStaticCover(data.coverPhoto))
    .map(({ id, data }) => ({
      id,
      data,
      name: String(data.name ?? "?"),
    }));

  console.log(`Auth: firebase-cli-rest`);
  console.log(
    `Project ${projectId}: ${restaurants.length} restaurants, ${docs.length} place(s) to sync covers…`,
  );

  await backfillDocs(docs, token, (id, patch) => patchRestaurantRest(accessToken, id, patch));
  return true;
}

async function main() {
  loadEnvFile();
  const token = mapboxToken();
  if (!token) {
    throw new Error(
      "Missing Mapbox public token in .env (VITE_MAPBOX_ACCESS_TOKEN or Lovable connector var).",
    );
  }

  if (await runWithAdminSdk(token)) return;
  if (await runWithFirebaseCliRest(token)) return;

  // Last resort: ADC without a path (rarely works here)
  if (!getApps().length) initializeApp({ credential: applicationDefault(), projectId });
  throw new Error("No usable credentials (service account or Firebase CLI login).");
}

main().catch((error) => {
  console.error(error);
  console.error(`
Backfill failed. Sign in to Firebase CLI, then retry:

  npx firebase login --reauth
  npm run backfill:mapbox-meta
`);
  process.exit(1);
});
