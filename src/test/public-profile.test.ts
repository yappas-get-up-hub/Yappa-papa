import { describe, expect, it } from "vitest";

import { publicProfileUser } from "@/lib/use-public-profile";
import { fromPublicProfile, toPublicProfile } from "@/lib/user-profile";

describe("public profile", () => {
  it("publishes only name, handle, bio and photo, trimmed", () => {
    expect(
      toPublicProfile({ name: " Ana ", handle: "@ana", bio: " hi ", photoURL: undefined }),
    ).toEqual({ name: "Ana", handle: "ana", bio: "hi", photoURL: "" });
  });

  it("ignores fields that aren't public or aren't strings", () => {
    expect(fromPublicProfile("u1", { name: "Ana", handle: 5, birthday: "2000-01-01" })).toEqual({
      uid: "u1",
      name: "Ana",
      handle: "",
      bio: "",
      photoURL: "",
    });
  });

  it("builds a Firestore-backed user that never clashes with sample ids", () => {
    const user = publicProfileUser({ uid: "abc", name: "", handle: "ana", bio: "", photoURL: "" });
    expect(user.id).toBe("fs:abc");
    expect(user.firestoreId).toBe("abc");
    expect(user.name).toBe("Yappas member");
    expect(user.photoURL).toBeUndefined();
    expect(user.tone).toBeGreaterThanOrEqual(1);
    expect(user.tone).toBeLessThanOrEqual(6);
  });
});
