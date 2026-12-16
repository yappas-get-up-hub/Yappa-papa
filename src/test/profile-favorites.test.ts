import { describe, expect, it } from "vitest";

import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";
import type { CheckIn } from "@/lib/types";

const visit = (id: string, restaurantId: string, userId = "me"): CheckIn => ({
  id,
  userId,
  restaurantId,
  createdAt: "2026-11-06T00:00:00Z",
  visitDate: "2026-11-06T00:00:00Z",
  photos: ["a.jpg"],
  rating: 4,
  aspects: { food: 4, service: 4, atmosphere: 4, value: 4 },
  review: "Good",
  dishes: [],
  likes: [],
  comments: [],
});

const withVisits = {
  ...initialState,
  checkIns: [
    visit("v1", "place-a"),
    visit("v2", "place-b"),
    visit("v3", "place-c"),
    visit("v4", "place-d", "priya"),
  ],
  profileFavorites: {
    ...initialState.profileFavorites,
    me: ["place-a", "place-b", "place-c"],
    priya: ["place-d"],
  },
};

describe("profile top three", () => {
  it("saves three visited restaurants in the chosen order", () => {
    const next = reducer(withVisits, {
      type: "setProfileFavorites",
      restaurantIds: ["place-c", "place-a", "place-b"],
    });
    expect(next.profileFavorites["me"]).toEqual(["place-c", "place-a", "place-b"]);
  });

  it("rejects more than three favorites", () => {
    const state = {
      ...withVisits,
      checkIns: [...withVisits.checkIns, visit("v5", "place-e")],
    };
    expect(
      reducer(state, {
        type: "setProfileFavorites",
        restaurantIds: ["place-a", "place-b", "place-c", "place-e"],
      }),
    ).toBe(state);
  });

  it("rejects restaurants the profile owner has not visited", () => {
    expect(
      reducer(withVisits, { type: "setProfileFavorites", restaurantIds: ["unknown"] }),
    ).toBe(withVisits);
  });

  it("rejects duplicate favorites", () => {
    expect(
      reducer(withVisits, {
        type: "setProfileFavorites",
        restaurantIds: ["place-a", "place-a", "place-b"],
      }),
    ).toBe(withVisits);
  });

  it("lets a friend like and switch to dislike with one vote per restaurant", () => {
    const liked = reducer(withVisits, {
      type: "reactToFavorite",
      profileId: "priya",
      restaurantId: "place-d",
      reaction: "like",
    });
    expect(liked.favoriteReactions).toContainEqual({
      userId: "me",
      profileId: "priya",
      restaurantId: "place-d",
      reaction: "like",
    });
    const disliked = reducer(liked, {
      type: "reactToFavorite",
      profileId: "priya",
      restaurantId: "place-d",
      reaction: "dislike",
    });
    expect(
      disliked.favoriteReactions.filter((r) => r.userId === "me" && r.profileId === "priya"),
    ).toEqual([
      { userId: "me", profileId: "priya", restaurantId: "place-d", reaction: "dislike" },
    ]);
  });

  it("removes a reaction when clicked again", () => {
    const action = {
      type: "reactToFavorite",
      profileId: "priya",
      restaurantId: "place-d",
      reaction: "like",
    } as const;
    expect(reducer(reducer(withVisits, action), action).favoriteReactions).toEqual(
      withVisits.favoriteReactions,
    );
  });

  it("prevents self reactions", () => {
    expect(
      reducer(withVisits, {
        type: "reactToFavorite",
        profileId: "me",
        restaurantId: "place-a",
        reaction: "like",
      }),
    ).toBe(withVisits);
  });

  it("prevents reactions from nonfriends", () => {
    expect(
      reducer(withVisits, {
        type: "reactToFavorite",
        profileId: "nora",
        restaurantId: "place-d",
        reaction: "like",
      }),
    ).toBe(withVisits);
  });

  it("prevents reactions on a restaurant outside the top three", () => {
    expect(
      reducer(withVisits, {
        type: "reactToFavorite",
        profileId: "priya",
        restaurantId: "place-a",
        reaction: "like",
      }),
    ).toBe(withVisits);
  });
});
