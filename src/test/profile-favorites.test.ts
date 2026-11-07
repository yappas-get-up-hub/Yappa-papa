import { describe, expect, it } from "vitest";
import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";

describe("profile top three", () => {
  it("saves three visited restaurants in the chosen order", () => {
    const next = reducer(initialState, { type: "setProfileFavorites", restaurantIds: ["fiamma", "olea", "ardoise"] });
    expect(next.profileFavorites.me).toEqual(["fiamma", "olea", "ardoise"]);
  });
  it("rejects more than three favorites", () => {
    const expanded = { ...initialState, checkIns: [...initialState.checkIns, { ...initialState.checkIns[0], id: "extra", userId: "me", restaurantId: "salvia" }] };
    // Narrow the copied fixture without assuming it exists.
    const sample = initialState.checkIns[0];
    if (!sample) throw new Error("Missing check-in fixture");
    const state = { ...expanded, checkIns: [...initialState.checkIns, { ...sample, id: "extra", userId: "me", restaurantId: "salvia" }] };
    expect(reducer(state, { type: "setProfileFavorites", restaurantIds: ["olea", "ardoise", "fiamma", "salvia"] })).toBe(state);
  });
  it("rejects restaurants the profile owner has not visited", () => {
    expect(reducer(initialState, { type: "setProfileFavorites", restaurantIds: ["kogen"] })).toBe(initialState);
  });
  it("rejects duplicate favorites", () => {
    expect(reducer(initialState, { type: "setProfileFavorites", restaurantIds: ["olea", "olea"] })).toBe(initialState);
  });
  it("lets a friend like and switch to dislike with one vote per restaurant", () => {
    const liked = reducer(initialState, { type: "reactToFavorite", profileId: "priya", restaurantId: "salvia", reaction: "like" });
    expect(liked.favoriteReactions).toContainEqual({ userId: "me", profileId: "priya", restaurantId: "salvia", reaction: "like" });
    const disliked = reducer(liked, { type: "reactToFavorite", profileId: "priya", restaurantId: "salvia", reaction: "dislike" });
    expect(disliked.favoriteReactions.filter((r) => r.userId === "me" && r.profileId === "priya")).toEqual([{ userId: "me", profileId: "priya", restaurantId: "salvia", reaction: "dislike" }]);
  });
  it("removes a reaction when clicked again", () => {
    const action = { type: "reactToFavorite", profileId: "priya", restaurantId: "salvia", reaction: "like" } as const;
    expect(reducer(reducer(initialState, action), action).favoriteReactions).toEqual(initialState.favoriteReactions);
  });
  it("prevents self reactions", () => {
    expect(reducer(initialState, { type: "reactToFavorite", profileId: "me", restaurantId: "olea", reaction: "like" })).toBe(initialState);
  });
  it("prevents reactions from nonfriends", () => {
    expect(reducer(initialState, { type: "reactToFavorite", profileId: "nora", restaurantId: "petitmatin", reaction: "like" })).toBe(initialState);
  });
  it("prevents reactions on a restaurant outside the top three", () => {
    expect(reducer(initialState, { type: "reactToFavorite", profileId: "priya", restaurantId: "olea", reaction: "like" })).toBe(initialState);
  });
});