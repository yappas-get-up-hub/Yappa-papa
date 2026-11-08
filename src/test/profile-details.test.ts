import { describe, expect, it } from "vitest";
import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";

describe("Personal details", () => {
  const details = { name: "Alex Rivera", handle: "alexeats", bio: "Dinner with friends", city: "Washington, DC", birthDate: "1995-11-12" };
  it("updates the current user's birthday and location", () => {
    const next = reducer(initialState, { type: "updateProfile", details });
    expect(next.users.find((user) => user.id === "me")).toMatchObject({ city: "Washington, DC", birthDate: "1995-11-12", birthday: "11-12" });
  });
  it("leaves other users unchanged", () => {
    const next = reducer(initialState, { type: "updateProfile", details });
    expect(next.users.find((user) => user.id === "priya")).toBe(initialState.users.find((user) => user.id === "priya"));
  });
});