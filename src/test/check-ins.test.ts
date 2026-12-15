import { describe, expect, it } from "vitest";

import { toFirestoreCheckIn, visitDateTimestamp } from "@/lib/check-ins";

describe("check-in mapping", () => {
  const input = {
    restaurantId: "restaurant_001",
    rating: 4.5,
    review: "  Great  ",
    dishes: [" Pho ", ""],
  };

  it("maps page fields to Firestore fields", () => {
    const fields = toFirestoreCheckIn(
      "uid1",
      input,
      { food: 5, service: 0, atmosphere: 3, value: 0 },
      ["https://example.com/1.jpg"],
      "2026-03-04",
    );
    expect(fields).toMatchObject({
      userId: "uid1",
      restaurantId: "restaurant_001",
      photos: ["https://example.com/1.jpg"],
      rating: 4.5,
      review: "Great",
      dishes: ["Pho"],
      food: 5,
      atmosphere: 3,
    });
    expect(fields).not.toHaveProperty("service");
    expect(fields).not.toHaveProperty("value");
    expect(fields.visitDate.toDate().toISOString()).toBe("2026-03-04T00:00:00.000Z");
  });

  it("keeps the rating within 0.5–5", () => {
    expect(toFirestoreCheckIn("u", { ...input, rating: 9 }, {}, [], "2026-01-01").rating).toBe(5);
  });

  it("stores the full check-in timestamp", () => {
    expect(visitDateTimestamp("2026-03-04T15:30:00.000Z").toDate().toISOString()).toBe(
      "2026-03-04T15:30:00.000Z",
    );
  });

  it("falls back to now for a malformed date", () => {
    const before = Date.now();
    const stamp = visitDateTimestamp("nope").toDate().getTime();
    const after = Date.now();
    expect(stamp).toBeGreaterThanOrEqual(before);
    expect(stamp).toBeLessThanOrEqual(after);
  });
});

describe("reading check-ins from Firestore", () => {
  it("maps a document to a diary entry", async () => {
    const { Timestamp } = await import("firebase/firestore");
    const { fromFirestoreCheckIn } = await import("@/lib/check-ins");
    const checkIn = fromFirestoreCheckIn(
      "c1",
      {
        userId: "uid1",
        restaurantId: "restaurant_001",
        rating: 4,
        food: 5,
        photos: ["https://example.com/1.jpg", 3],
        review: "Good",
        dishes: ["Pho"],
        visitDate: Timestamp.fromDate(new Date("2026-03-04T12:00:00Z")),
      },
      "fs:uid1",
    );
    expect(checkIn).toMatchObject({
      id: "c1",
      userId: "fs:uid1",
      restaurantId: "restaurant_001",
      visitDate: "2026-03-04T12:00:00.000Z",
      photos: ["https://example.com/1.jpg"],
      aspects: { food: 5, service: 4, atmosphere: 4, value: 4 },
    });
  });

  it("skips documents without a restaurant", async () => {
    const { fromFirestoreCheckIn } = await import("@/lib/check-ins");
    expect(fromFirestoreCheckIn("c2", { rating: 3 }, "me")).toBeNull();
  });
});
