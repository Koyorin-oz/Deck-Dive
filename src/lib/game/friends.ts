/**
 * Friends: what the server and the browser agree on. Friends find each other
 * by a public code, never by email, and only friends can write to each other.
 */
import type { AvatarId, GameMode } from "./types";

/** No 0/O or 1/I, so a code read aloud or off a screen comes out right. */
export const FRIEND_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const FRIEND_CODE_LENGTH = 8;
/** Seen by the server this recently: shown as online. */
export const ONLINE_WINDOW_S = 60;
export const MAX_DM_CHARS = 500;
/** Messages per page of a thread. */
export const DM_PAGE = 30;
/** An invite stays joinable this long, as long as the room still waits for divers. */
export const INVITE_TTL_MINUTES = 30;
export const MAX_FRIENDS = 200;
/** How often a signed-in page asks for its unread messages, requests and invites. */
export const INBOX_POLL_MS = 8000;
/** How often an open conversation asks for new messages. */
export const THREAD_POLL_MS = 3000;

export function newFriendCode(randomIndex: (size: number) => number): string {
  let code = "";
  for (let i = 0; i < FRIEND_CODE_LENGTH; i++) code += FRIEND_CODE_ALPHABET[randomIndex(FRIEND_CODE_ALPHABET.length)];
  return code;
}

/** Reads a code however it was typed or pasted ("abcd-2345", a share link); null when it cannot be one. */
export function normalizeFriendCode(raw: string): string | null {
  const fromLink = /[?&]add=([^&#\s]+)/.exec(raw)?.[1] ?? raw;
  const code = fromLink.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== FRIEND_CODE_LENGTH) return null;
  return [...code].every((char) => FRIEND_CODE_ALPHABET.includes(char)) ? code : null;
}

/** "ABCD-2345": easier to read out than eight letters in a row. */
export function formatFriendCode(code: string): string {
  return code.length === FRIEND_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function isOnline(lastSeenMs: number | null, nowMs: number): boolean {
  return lastSeenMs !== null && nowMs - lastSeenMs < ONLINE_WINDOW_S * 1000;
}

/** A pair is stored once, the lower id first. */
export function orderPair(a: string, b: string): { low: string; high: string } {
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

export interface FriendshipRow {
  status: "pending" | "accepted" | "blocked";
  requested_by: string;
  blocked_by: string | null;
}

export type Relation = "none" | "friends" | "incoming" | "outgoing" | "blocked" | "blocked_by_them";

/** How a pair looks from one side. */
export function relationOf(row: FriendshipRow | null | undefined, me: string): Relation {
  if (!row) return "none";
  if (row.status === "accepted") return "friends";
  if (row.status === "blocked") return row.blocked_by === me ? "blocked" : "blocked_by_them";
  return row.requested_by === me ? "outgoing" : "incoming";
}

/**
 * What sending a request does. Asking someone who already asked you makes you
 * friends. Someone who blocked you looks like a code that does not exist, so a
 * block is never revealed. Asking someone you blocked lifts the block.
 */
export type RequestStep = "create" | "accept" | "already_friends" | "already_sent" | "hidden" | "unblock_and_create";

export function requestStep(relation: Relation): RequestStep {
  switch (relation) {
    case "none":
      return "create";
    case "incoming":
      return "accept";
    case "friends":
      return "already_friends";
    case "outgoing":
      return "already_sent";
    case "blocked":
      return "unblock_and_create";
    case "blocked_by_them":
      return "hidden";
  }
}

/** An invite can still be followed: recent, and its room has not left without you. */
export function inviteLive(createdMs: number, phase: string | null, nowMs: number): boolean {
  return phase === "lobby" && nowMs - createdMs < INVITE_TTL_MINUTES * 60_000;
}

export interface Person {
  code: string;
  name: string;
  avatar: AvatarId;
  online: boolean;
}

export type Card = Omit<Person, "online">;

export interface FriendEntry extends Person {
  unread: number;
}

export interface PendingEntry extends Person {
  at: number;
}

export interface FriendsList {
  me: Card;
  friends: FriendEntry[];
  incoming: PendingEntry[];
  outgoing: PendingEntry[];
  blocked: Card[];
}

export interface RoomInvite {
  id: number;
  from: Person;
  room: string;
  mode: GameMode;
  at: number;
  read: boolean;
}

export interface Inbox {
  me: Card;
  /** Unread messages, invites included, from friends. */
  unread: number;
  /** Friends with unread messages. */
  threads: { code: string; name: string; unread: number }[];
  /** Requests waiting for an answer. */
  requests: number;
  invites: RoomInvite[];
}

export interface DirectMessage {
  id: number;
  mine: boolean;
  kind: "text" | "invite";
  body: string;
  room: string | null;
  at: number;
  /** An invite whose room still waits for divers. */
  live: boolean;
}

export interface Thread {
  friend: Person;
  messages: DirectMessage[];
  /** Older messages exist before the first one. */
  more: boolean;
}

/** The name to show for someone who never picked one. */
export function displayName(person: { name: string; code: string }): string {
  return person.name.trim() || formatFriendCode(person.code);
}

/** Online first, then whoever wrote to you, then by name. */
export function sortFriends<T extends Person & { unread: number }>(friends: readonly T[]): T[] {
  return [...friends].sort(
    (a, b) =>
      Number(b.online) - Number(a.online) ||
      Number(b.unread > 0) - Number(a.unread > 0) ||
      displayName(a).localeCompare(displayName(b)),
  );
}

/** Adds a page of messages to a thread: each id once, oldest first. */
export function mergeMessages<T extends { id: number }>(current: readonly T[], incoming: readonly T[]): T[] {
  const byId = new Map<number, T>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** Badge on the account chip: unread messages and requests waiting for an answer, capped for display. */
export function badgeCount(unread: number, requests: number): string | null {
  const total = unread + requests;
  if (total <= 0) return null;
  return total > 9 ? "9+" : String(total);
}
