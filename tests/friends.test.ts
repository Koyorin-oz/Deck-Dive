import { describe, expect, it } from "vitest";
import {
  badgeCount,
  displayName,
  FRIEND_CODE_ALPHABET,
  FRIEND_CODE_LENGTH,
  formatFriendCode,
  INVITE_TTL_MINUTES,
  inviteLive,
  MAX_DM_CHARS,
  isOnline,
  mergeMessages,
  newFriendCode,
  normalizeFriendCode,
  ONLINE_WINDOW_S,
  orderPair,
  relationOf,
  requestStep,
  sortFriends,
  type FriendEntry,
} from "@/lib/game/friends";
import { directMessageSchema, friendTargetSchema, roomInviteSchema } from "@/lib/server/schemas";

describe("friend codes", () => {
  it("draws eight characters from an alphabet with nothing to mix up", () => {
    let seed = 0;
    const code = newFriendCode((size) => seed++ % size);
    expect(code).toHaveLength(FRIEND_CODE_LENGTH);
    expect([...code].every((char) => FRIEND_CODE_ALPHABET.includes(char))).toBe(true);
    expect(FRIEND_CODE_ALPHABET).not.toMatch(/[01IO]/);
  });

  it("reads a code however it was typed or pasted", () => {
    expect(normalizeFriendCode("ABCD2345")).toBe("ABCD2345");
    expect(normalizeFriendCode("abcd-2345")).toBe("ABCD2345");
    expect(normalizeFriendCode(" ab cd 23 45 ")).toBe("ABCD2345");
    expect(normalizeFriendCode("https://deck-dive.com/friends?add=abcd2345")).toBe("ABCD2345");
    expect(normalizeFriendCode("https://deck-dive.com/friends?x=1&add=ABCD-2345#top")).toBe("ABCD2345");
  });

  it("refuses what cannot be a code", () => {
    for (const raw of ["", "ABC", "ABCD23456", "ABCD-234O", "ABCD-2341", "ABCD_2345", "a@b.co"]) {
      expect(normalizeFriendCode(raw)).toBeNull();
    }
  });

  it("formats a code in two halves", () => {
    expect(formatFriendCode("ABCD2345")).toBe("ABCD-2345");
    expect(formatFriendCode("short")).toBe("short");
  });
});

describe("relations", () => {
  const me = "a";
  it("reads a pair from either side", () => {
    expect(relationOf(null, me)).toBe("none");
    expect(relationOf({ status: "accepted", requested_by: "b", blocked_by: null }, me)).toBe("friends");
    expect(relationOf({ status: "pending", requested_by: "a", blocked_by: null }, me)).toBe("outgoing");
    expect(relationOf({ status: "pending", requested_by: "b", blocked_by: null }, me)).toBe("incoming");
    expect(relationOf({ status: "blocked", requested_by: "a", blocked_by: "a" }, me)).toBe("blocked");
    expect(relationOf({ status: "blocked", requested_by: "b", blocked_by: "b" }, me)).toBe("blocked_by_them");
  });

  it("decides what a request does", () => {
    expect(requestStep("none")).toBe("create");
    expect(requestStep("incoming")).toBe("accept");
    expect(requestStep("friends")).toBe("already_friends");
    expect(requestStep("outgoing")).toBe("already_sent");
    expect(requestStep("blocked")).toBe("unblock_and_create");
    // Someone who blocked you looks like a code that does not exist.
    expect(requestStep("blocked_by_them")).toBe("hidden");
  });

  it("stores each pair once, lower id first", () => {
    expect(orderPair("b", "a")).toEqual({ low: "a", high: "b" });
    expect(orderPair("a", "b")).toEqual({ low: "a", high: "b" });
  });
});

describe("presence and invites", () => {
  const now = Date.UTC(2026, 11, 14, 20, 0);
  it("is online when seen within the window", () => {
    expect(isOnline(now - 5_000, now)).toBe(true);
    expect(isOnline(now - ONLINE_WINDOW_S * 1000 + 1, now)).toBe(true);
    expect(isOnline(now - ONLINE_WINDOW_S * 1000, now)).toBe(false);
    expect(isOnline(null, now)).toBe(false);
  });

  it("keeps an invite joinable while its room waits, for a while", () => {
    expect(inviteLive(now - 60_000, "lobby", now)).toBe(true);
    expect(inviteLive(now - INVITE_TTL_MINUTES * 60_000, "lobby", now)).toBe(false);
    expect(inviteLive(now - 60_000, "question", now)).toBe(false);
    expect(inviteLive(now - 60_000, null, now)).toBe(false);
  });
});

describe("lists and threads", () => {
  const friend = (code: string, name: string, online: boolean, unread = 0): FriendEntry => ({
    code,
    name,
    avatar: "jelly",
    online,
    unread,
  });

  it("names someone who never picked a name by their code", () => {
    expect(displayName({ name: "  ", code: "ABCD2345" })).toBe("ABCD-2345");
    expect(displayName({ name: "Lina", code: "ABCD2345" })).toBe("Lina");
  });

  it("lists online friends first, then those who wrote, then by name", () => {
    const sorted = sortFriends([
      friend("C", "Zed", false),
      friend("D", "Bob", false, 2),
      friend("A", "Yan", true),
      friend("B", "Ana", true),
      friend("E", "Al", false),
    ]);
    expect(sorted.map((entry) => entry.name)).toEqual(["Ana", "Yan", "Bob", "Al", "Zed"]);
  });

  it("merges pages of a thread: each message once, oldest first", () => {
    const merged = mergeMessages(
      [{ id: 3, body: "c" }, { id: 1, body: "a" }],
      [{ id: 3, body: "c2" }, { id: 2, body: "b" }, { id: 4, body: "d" }],
    );
    expect(merged).toEqual([
      { id: 1, body: "a" },
      { id: 2, body: "b" },
      { id: 3, body: "c2" },
      { id: 4, body: "d" },
    ]);
  });

  it("validates codes and messages at the API", () => {
    expect(friendTargetSchema.parse({ code: "abcd-2345" })).toEqual({ code: "ABCD2345" });
    expect(friendTargetSchema.safeParse({ code: "nope" }).success).toBe(false);
    expect(directMessageSchema.parse({ text: "  hi\u0000\u202e  there\n" })).toEqual({ text: "hi there" });
    expect(directMessageSchema.parse({ text: "x".repeat(MAX_DM_CHARS + 50) }).text).toHaveLength(MAX_DM_CHARS);
    expect(directMessageSchema.safeParse({ text: " \u200b " }).success).toBe(false);
    expect(roomInviteSchema.safeParse({ code: "ABCD2345", room: "KRAKN" }).success).toBe(true);
    expect(roomInviteSchema.safeParse({ code: "ABCD2345", room: "krakn" }).success).toBe(false);
  });

  it("caps the badge for display", () => {
    expect(badgeCount(0, 0)).toBeNull();
    expect(badgeCount(2, 1)).toBe("3");
    expect(badgeCount(8, 4)).toBe("9+");
  });
});
