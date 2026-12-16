import { deleteField, Timestamp } from "firebase/firestore";
import { describe, expect, it } from "vitest";

import { initialState } from "@/lib/mock-data";
import { reducer } from "@/lib/store-reducer";
import { fromFirestoreUser, toFirestoreUser } from "@/lib/user-profile";

const details = {
  name: " Alex Rivera ",
  handle: "@alexeats",
  bio: "Dinner with friends ",
  city: "Washington, DC",
  birthDate: "1995-11-12",
  photoURL: "https://example.com/me.jpg",
};

describe("Firestore user profile mapping", () => {
  it("maps Firestore fields onto the profile form fields", () => {
    expect(
      fromFirestoreUser({
        bio: "About me",
        birthday: "1995-11-12",
        city: "Brooklyn",
        handle: "@alex",
        name: "Alex",
        photoURL: "https://x/y.png",
      }),
    ).toEqual({
      bio: "About me",
      birthDate: "1995-11-12",
      city: "Brooklyn",
      handle: "alex",
      name: "Alex",
      photoURL: "https://x/y.png",
    });
  });

  it("reads Timestamp birthdays and skips missing or mistyped fields", () => {
    const mapped = fromFirestoreUser({
      birthday: Timestamp.fromDate(new Date("1990-02-03T00:00:00Z")),
      name: 42,
      extra: "ignored",
    });
    expect(mapped).toEqual({ birthDate: "1990-02-03" });
  });

  it("writes trimmed form values under the Firestore field names", () => {
    expect(toFirestoreUser(details)).toEqual({
      name: "Alex Rivera",
      handle: "alexeats",
      bio: "Dinner with friends",
      city: "Washington, DC",
      photoURL: "https://example.com/me.jpg",
      birthday: "1995-11-12",
    });
  });

  it("keeps the document's birthday type and removes an empty birthday", () => {
    expect(toFirestoreUser(details, "timestamp").birthday).toEqual(
      Timestamp.fromDate(new Date("1995-11-12T00:00:00Z")),
    );
    expect(toFirestoreUser({ ...details, birthDate: "" }).birthday).toEqual(deleteField());
  });
});

describe("setProfilePhoto", () => {
  it("changes only the current user's photo, and an empty value removes it", () => {
    const withPhoto = reducer(initialState, {
      type: "setProfilePhoto",
      photoURL: "data:image/jpeg;base64,AAA",
    });
    const me = withPhoto.users.find((user) => user.id === "me");
    expect(me).toMatchObject({ photoURL: "data:image/jpeg;base64,AAA", city: "Brooklyn, NY" });
    const removed = reducer(withPhoto, { type: "setProfilePhoto", photoURL: "" });
    expect(removed.users.find((user) => user.id === "me")?.photoURL).toBeUndefined();
  });
});

describe("hydrateProfile", () => {
  it("overlays loaded fields on the current user and derives the month-day birthday", () => {
    const next = reducer(initialState, {
      type: "hydrateProfile",
      details: { city: "Austin, TX", birthDate: "1992-07-04" },
    });
    const me = next.users.find((user) => user.id === "me");
    expect(me).toMatchObject({
      city: "Austin, TX",
      birthDate: "1992-07-04",
      birthday: "07-04",
      handle: "alexeats",
    });
  });

  it("sets firestoreId, clears sample following, and ignores empty name/handle", () => {
    const next = reducer(initialState, {
      type: "hydrateProfile",
      details: { name: "", handle: "  ", city: "Falls Church" },
      firestoreId: "uid-rato",
    });
    const me = next.users.find((user) => user.id === "me");
    expect(me).toMatchObject({
      name: "Alex Rivera",
      handle: "alexeats",
      city: "Falls Church",
      firestoreId: "uid-rato",
      following: [],
    });
  });

  it("keeps the sample dining circle for the Alex Rivera demo host", () => {
    const next = reducer(initialState, {
      type: "hydrateProfile",
      details: { name: "Alex Rivera", handle: "alexeats" },
      firestoreId: "uid-alex",
      keepSampleFollowing: true,
    });
    const me = next.users.find((user) => user.id === "me");
    expect(me?.firestoreId).toBe("uid-alex");
    expect(me?.following).toEqual(initialState.users.find((user) => user.id === "me")?.following);
  });
});
