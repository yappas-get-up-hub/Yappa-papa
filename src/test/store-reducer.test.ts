import { describe, expect, it } from "vitest";

import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";

const input = {
  restaurantId: "kogen",
  photos: [],
  rating: 4.5,
  aspects: { food: 5, service: 4, atmosphere: 4, value: 3 },
  review: "Great",
  dishes: [],
  visitDate: "2026-11-06T00:00:00Z",
};

describe("store reducer", () => {
  it("puts a new check-in at the top of the feed, owned by the current user", () => {
    const next = reducer(initialState, { type: "addCheckIn", input, id: "new", createdAt: "x" });
    expect(next.checkIns[0]!.id).toBe("new");
    expect(next.checkIns[0]!.userId).toBe("me");
    expect(next.checkIns).toHaveLength(initialState.checkIns.length + 1);
  });

  it("removes a restaurant from the saved list once you check in there", () => {
    expect(initialState.saved).toContain("kogen");
    const next = reducer(initialState, { type: "addCheckIn", input, id: "new", createdAt: "x" });
    expect(next.saved).not.toContain("kogen");
  });

  it("removes your own check-in from the feed", () => {
    const added = reducer(initialState, { type: "addCheckIn", input, id: "mine", createdAt: "x" });
    const next = reducer(added, { type: "removeCheckIn", checkInId: "mine" });
    expect(next.checkIns.find((c) => c.id === "mine")).toBeUndefined();
  });

  it("updates review and photos on your own check-in", () => {
    const added = reducer(initialState, {
      type: "addCheckIn",
      input: { ...input, photos: ["a.jpg"], review: "Old" },
      id: "mine",
      createdAt: "x",
    });
    const next = reducer(added, {
      type: "updateCheckIn",
      checkInId: "mine",
      review: "  New review  ",
      photos: ["b.jpg", "c.jpg"],
    });
    expect(next.checkIns.find((c) => c.id === "mine")).toMatchObject({
      review: "New review",
      photos: ["b.jpg", "c.jpg"],
    });
  });

  it("does not remove someone else's check-in", () => {
    const other = initialState.checkIns.find((c) => c.userId !== "me")!;
    const next = reducer(initialState, { type: "removeCheckIn", checkInId: other.id });
    expect(next).toBe(initialState);
  });

  it("toggles saving a restaurant on and off", () => {
    const once = reducer(initialState, { type: "toggleSave", restaurantId: "salvia" });
    expect(once.saved).toContain("salvia");
    const twice = reducer(once, { type: "toggleSave", restaurantId: "salvia" });
    expect(twice.saved).not.toContain("salvia");
  });

  it("toggles your like on a check-in", () => {
    const target = initialState.checkIns.find((c) => !c.likes.includes("me"))!;
    const liked = reducer(initialState, { type: "toggleLike", checkInId: target.id });
    expect(liked.checkIns.find((c) => c.id === target.id)!.likes).toContain("me");
    const unliked = reducer(liked, { type: "toggleLike", checkInId: target.id });
    expect(unliked.checkIns.find((c) => c.id === target.id)!.likes).not.toContain("me");
  });

  it("ignores empty comments", () => {
    const next = reducer(initialState, {
      type: "addComment",
      checkInId: "c1",
      text: "   ",
      id: "x",
      createdAt: "x",
    });
    expect(next).toBe(initialState);
  });
});
