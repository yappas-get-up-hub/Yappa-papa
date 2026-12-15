import { describe, expect, it } from "vitest";

import { followDocId, followUser, mutualFollowCount, mutualFollowIds } from "@/lib/follows";

describe("follows", () => {
  it("keys a follow by follower then followed person", () => {
    expect(followDocId("alice", "bob")).toBe("alice_bob");
  });

  it("refuses to follow yourself", async () => {
    await expect(followUser("alice", "alice")).rejects.toThrow();
  });
});

describe("friends", () => {
  it("counts only people who follow each other", () => {
    expect(mutualFollowCount(["a", "b", "c"], ["b", "c", "d"])).toBe(2);
    expect(mutualFollowCount(["a"], ["b"])).toBe(0);
    expect(mutualFollowCount([], [])).toBe(0);
  });
});

describe("friend ids", () => {
  it("lists each mutual follow once, sorted", () => {
    expect(mutualFollowIds(["c", "a", "b", "a"], ["a", "c"])).toEqual(["a", "c"]);
  });
});
