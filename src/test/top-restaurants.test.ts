import { GeoPoint } from "firebase/firestore";
import { describe, expect, it } from "vitest";

import {
  nextReaction,
  planTopThreeSave,
  restaurantFromFirestore,
  topRestaurantDocId,
  voteDocId,
  type TopRestaurantEntry,
} from "@/lib/top-restaurants";

const entry = (
  rank: number,
  restaurantId: string,
  likeCount = 0,
  dislikeCount = 0,
): TopRestaurantEntry => ({
  id: topRestaurantDocId("u1", rank),
  rank,
  restaurantId,
  photo: `${restaurantId}.jpg`,
  userId: "u1",
  likeCount,
  dislikeCount,
});
const photoFor = (id: string) => `https://img/${id}.jpg`;

describe("Top Three save plan", () => {
  it("writes rank, restaurantId, photo and userId for each pick, keyed {userId}_{rank}", () => {
    const plan = planTopThreeSave("u1", [], ["a", "b"], photoFor);
    expect(plan.sets).toEqual([
      {
        id: "u1_1",
        isNew: true,
        data: {
          rank: 1,
          restaurantId: "a",
          photo: "https://img/a.jpg",
          userId: "u1",
          likeCount: 0,
          dislikeCount: 0,
        },
      },
      {
        id: "u1_2",
        isNew: true,
        data: {
          rank: 2,
          restaurantId: "b",
          photo: "https://img/b.jpg",
          userId: "u1",
          likeCount: 0,
          dislikeCount: 0,
        },
      },
    ]);
    // Nothing to delete: rank 3 was never saved.
    expect(plan.deletes).toEqual([]);
  });

  it("keeps counts when a restaurant moves rank and reports removed restaurants", () => {
    const plan = planTopThreeSave(
      "u1",
      [entry(1, "a", 4, 1), entry(2, "b", 2, 0)],
      ["c", "a"],
      photoFor,
    );
    expect(
      plan.sets.map((set) => [
        set.id,
        set.data.restaurantId,
        set.data.likeCount,
        set.data.dislikeCount,
        set.isNew,
      ]),
    ).toEqual([
      ["u1_1", "c", 0, 0, true],
      ["u1_2", "a", 4, 1, false],
    ]);
    expect(plan.removedRestaurantIds).toEqual(["b"]);
  });

  it("skips empty slots so ranks stay 1, 2, 3 without gaps", () => {
    const plan = planTopThreeSave("u1", [], ["", "b", ""], photoFor);
    expect(plan.sets.map((set) => set.id)).toEqual(["u1_1"]);
    expect(plan.deletes).toEqual([]);
  });

  it("deletes only rank documents that already exist", () => {
    const plan = planTopThreeSave("u1", [entry(1, "a"), entry(2, "b")], ["a"], photoFor);
    expect(plan.deletes).toEqual(["u1_2"]);
  });
});

describe("Top Three reactions", () => {
  it("adds, removes and switches a visitor's reaction with matching count changes", () => {
    expect(nextReaction(null, "like")).toEqual({ next: "like", likeDelta: 1, dislikeDelta: 0 });
    expect(nextReaction("like", "like")).toEqual({ next: null, likeDelta: -1, dislikeDelta: 0 });
    expect(nextReaction("like", "dislike")).toEqual({
      next: "dislike",
      likeDelta: -1,
      dislikeDelta: 1,
    });
  });

  it("keys votes as {voterId}_{profileUserId}_{restaurantId}", () => {
    expect(voteDocId("v", "u1", "r1")).toBe("v_u1_r1");
  });
});

describe("Firestore restaurant mapping", () => {
  it("maps coverPhoto, cuisine list, price level and location", () => {
    expect(
      restaurantFromFirestore("restaurant_001", {
        name: "Salvia",
        cuisine: ["Italian", "Wine bar"],
        city: "Brooklyn",
        state: "NY",
        priceLevel: 3,
        coverPhoto: "https://img/salvia.jpg",
        description: "Pasta",
        location: new GeoPoint(40.7, -73.9),
      }),
    ).toEqual({
      id: "restaurant_001",
      name: "Salvia",
      cuisine: "Italian, Wine bar",
      neighborhood: "Brooklyn",
      city: "Brooklyn, NY",
      price: 3,
      image: "https://img/salvia.jpg",
      blurb: "Pasta",
      tags: [],
      lat: 40.7,
      lng: -73.9,
    });
  });
});
