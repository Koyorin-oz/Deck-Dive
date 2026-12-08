import type { AvatarId } from "./types";

export const MAX_DECKS = 5;
export const MAX_PLAYERS = 40;
export const MAX_NAME_LENGTH = 16;

export const QUESTION_COUNTS = [5, 10, 15, 20] as const;
export const SECONDS_OPTIONS = [15, 25, 40] as const;
export const DEFAULT_QUESTION_COUNT = 10;
export const DEFAULT_SECONDS = 25;

/** Spare questions generated beyond one game, so a rematch gets fresh ones. */
export const POOL_FACTOR = 1.5;
export const MAX_POOL = 30;

export const COUNTDOWN_MS = 4000;
export const REVEAL_MS = 8000;
/** Latency allowance: an answer sent on the buzzer still counts. */
export const ANSWER_GRACE_MS = 700;
/** A player who has not polled for this long no longer holds up the room. */
export const CONNECTED_WINDOW_S = 12;

/** Lantern Party: the elimination mode. */
export const MIN_PARTY_PLAYERS = 2;
export const MAX_PARTY_PLAYERS = 12;
export const PARTY_LIVES = [1, 2, 3] as const;
export const DEFAULT_PARTY_LIVES = 2;
/** How long the room looks at a lantern that just went out. */
export const POP_MS = 5000;
/**
 * A lantern passed with its fuse nearly out is saved: it burns this long for
 * its new holder. Each save is shorter than the last, down to the floor, so
 * no room can keep one lantern alight for ever.
 */
export const PARTY_MIN_FUSE_MS = 6000;
export const PARTY_FUSE_STEP_MS = 800;
export const PARTY_FLOOR_FUSE_MS = 2500;
/** What a wrong pick or a swapped question costs the holder. */
export const PARTY_BURN_MS = 4000;
/** The lantern flickers for everyone in its last seconds. */
export const PARTY_HOT_MS = 4000;

export const MAX_CHAT_CHARS = 160;
/** Lines of chat sent with the state of a room. */
export const CHAT_HISTORY = 40;
export const MAX_PUBLIC_ROOMS = 30;

/** Tries at an open question before it locks. */
export const MAX_ATTEMPTS = 3;
export const MAX_ANSWER_CHARS = 80;
export const MAX_POINTS = 100;
export const BASE_POINTS = 50;

/** Challenger Deep: a perfect game lands exactly on the trench floor. */
export const TRENCH_DEPTH_M = 10935;

export const ROOM_TTL_DAYS = 7;

export const ROOM_CODE_LENGTH = 5;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Keeps only what a room code can contain, so "ab cde" and "AB-CDE" both work. */
export function normalizeRoomCode(raw: string): string {
  return [...raw.toUpperCase()]
    .filter((char) => ROOM_CODE_ALPHABET.includes(char))
    .join("")
    .slice(0, ROOM_CODE_LENGTH);
}

export const AVATARS: readonly AvatarId[] = [
  "jelly",
  "crab",
  "octo",
  "fish",
  "turtle",
  "star",
  "angler",
  "squid",
];

/** Limits on the slide text a browser may send for question generation. */
export const MAX_SLIDES_PER_DECK = 400;
export const MAX_SLIDE_CHARS = 4000;
export const MAX_TOTAL_CHARS = 240_000;
export const MAX_CREATE_BODY_BYTES = 1_500_000;

export interface Zone {
  id: "sunlight" | "twilight" | "midnight" | "abyssal" | "hadal";
  from: number;
  to: number;
}

export const ZONES: readonly Zone[] = [
  { id: "sunlight", from: 0, to: 200 },
  { id: "twilight", from: 200, to: 1000 },
  { id: "midnight", from: 1000, to: 4000 },
  { id: "abyssal", from: 4000, to: 6000 },
  { id: "hadal", from: 6000, to: TRENCH_DEPTH_M },
];

export function zoneAt(depth: number): Zone {
  return ZONES.find((z) => depth < z.to) ?? ZONES[ZONES.length - 1];
}
