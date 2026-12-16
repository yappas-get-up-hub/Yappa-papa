import { describe, expect, it } from "vitest";

import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";
import type { CheckIn } from "@/lib/types";

const input = {
  restaurantId: "place-1",
  photos: ["a.jpg"],
  rating: 4.5,
  aspects: { food: 5, service: 4, atmosphere: 4, value: 3 },
  review: "Great",
  dishes: [],
  visitDate: "2026-11-06T00:00:00Z",
};

const otherCheckIn: CheckIn = {
  id: "other",
  userId: "priya",
  restaurantId: "place-2",
  createdAt: "2026-11-05T00:00:00Z",
  visitDate: "2026-11-05T00:00:00Z",
  photos: ["b.jpg"],
  rating: 4,
  aspects: { food: 4, service: 4, atmosphere: 4, value: 4 },
  review: "Nice",
  dishes: [],
  likes: [],
  comments: [],
};

describe("store reducer", () => {
  it("puts a new check-in at the top of the feed, owned by the current user", () => {
    const next = reducer(initialState, { type: "addCheckIn", input, id: "new", createdAt: "x" });
    expect(next.checkIns[0]!.id).toBe("new");
    expect(next.checkIns[0]!.userId).toBe("me");
    expect(next.checkIns).toHaveLength(1);
  });

  it("removes a restaurant from the saved list once you check in there", () => {
    const saved = reducer(initialState, { type: "toggleSave", restaurantId: "place-1" });
    expect(saved.saved).toContain("place-1");
    const next = reducer(saved, { type: "addCheckIn", input, id: "new", createdAt: "x" });
    expect(next.saved).not.toContain("place-1");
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
    const withOther = { ...initialState, checkIns: [otherCheckIn] };
    const next = reducer(withOther, { type: "removeCheckIn", checkInId: otherCheckIn.id });
    expect(next).toBe(withOther);
  });

  it("toggles saving a restaurant on and off", () => {
    const once = reducer(initialState, { type: "toggleSave", restaurantId: "place-1" });
    expect(once.saved).toContain("place-1");
    const twice = reducer(once, { type: "toggleSave", restaurantId: "place-1" });
    expect(twice.saved).not.toContain("place-1");
  });

  it("toggles your like on a check-in", () => {
    const withOther = { ...initialState, checkIns: [otherCheckIn] };
    const liked = reducer(withOther, { type: "toggleLike", checkInId: otherCheckIn.id });
    expect(liked.checkIns.find((c) => c.id === otherCheckIn.id)!.likes).toContain("me");
    const unliked = reducer(liked, { type: "toggleLike", checkInId: otherCheckIn.id });
    expect(unliked.checkIns.find((c) => c.id === otherCheckIn.id)!.likes).not.toContain("me");
  });

  it("ignores empty comments", () => {
    const withOther = { ...initialState, checkIns: [otherCheckIn] };
    const next = reducer(withOther, {
      type: "addComment",
      checkInId: otherCheckIn.id,
      text: "   ",
      id: "x",
      createdAt: "x",
    });
    expect(next).toBe(withOther);
  });
});
