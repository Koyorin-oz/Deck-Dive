import "server-only";
import { z } from "zod";
import {
  AVATARS,
  DEFAULT_PARTY_LIVES,
  MAX_ANSWER_CHARS,
  MAX_CHAT_CHARS,
  MAX_DECKS,
  MAX_NAME_LENGTH,
  MAX_SLIDES_PER_DECK,
  MAX_SLIDE_CHARS,
  PARTY_LIVES,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SECONDS_OPTIONS,
} from "@/lib/game/constants";
import { MAX_DM_CHARS, normalizeFriendCode } from "@/lib/game/friends";
import { PLAN_LIMITS } from "@/lib/game/plans";
import type { AvatarId } from "@/lib/game/types";
import { STARTER_IDS } from "@/lib/questions/starters/catalog";

/** One line of visible text: no control characters, single spaces. */
function line(max: number) {
  return z
    .string()
    .max(max * 4)
    .transform((value) =>
      value
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max),
    );
}

export const hostSchema = z.object({
  name: line(MAX_NAME_LENGTH).refine((name) => name.length > 0),
  avatar: z.enum(AVATARS as readonly [AvatarId, ...AvatarId[]]),
});

const slideSchema = z.object({
  index: z.number().int().min(1).max(10_000),
  title: line(200),
  lines: z.array(line(MAX_SLIDE_CHARS)).max(400),
  notes: line(MAX_SLIDE_CHARS),
});

const deckSchema = z.object({
  name: line(80).refine((name) => name.length > 0),
  slides: z.array(slideSchema).min(1).max(MAX_SLIDES_PER_DECK),
});

function oneOf<T extends number>(values: readonly T[]) {
  return z.number().refine((value): value is T => (values as readonly number[]).includes(value));
}

export const createSchema = z.object({
  host: hostSchema,
  /** Checked against the account's plan by the route. */
  questionCount: oneOf(PLAN_LIMITS.pro.questionCounts),
  secondsPerQuestion: oneOf(SECONDS_OPTIONS),
  lang: z.enum(["fr", "en"]),
  /** Built-in packs to play, instead of decks. */
  starters: z.array(z.enum(STARTER_IDS)).min(1).max(MAX_DECKS).optional(),
  decks: z.array(deckSchema).max(PLAN_LIMITS.pro.decks).optional(),
  mode: z.enum(["classic", "party"]).default("classic"),
  /** Party only: lives each diver starts with. */
  lives: oneOf(PARTY_LIVES).default(DEFAULT_PARTY_LIVES),
  /** Lists the room among the public ones while it waits for divers. */
  isPublic: z.boolean().default(false),
});

export const dailySchema = z.object({
  host: hostSchema,
  lang: z.enum(["fr", "en"]),
  /** A random id the browser keeps, so a diver gets one Daily Dive a day. */
  diver: z.string().regex(/^[a-f0-9]{32}$/),
  /** Pro only: a past day from the archive. Today when absent. */
  day: z.number().int().min(1).optional(),
});

export const loginEmailSchema = z.object({
  email: z.email().max(254),
  lang: z.enum(["fr", "en"]),
  next: z.string().max(200).optional(),
});

export const verifySchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });

/** One typed answer: a single line, with nothing invisible in it. */
export const typedAnswer = line(MAX_ANSWER_CHARS);

export const chatLine = line(MAX_CHAT_CHARS);

/** A friend code however it was typed: "abcd-2345", with spaces, or a whole share link. */
export const friendCode = z
  .string()
  .max(200)
  .transform((value, ctx) => {
    const code = normalizeFriendCode(value);
    if (code === null) {
      ctx.addIssue({ code: "custom", message: "friend code" });
      return z.NEVER;
    }
    return code;
  });

export const friendTargetSchema = z.object({ code: friendCode });
export const friendRespondSchema = z.object({ code: friendCode, accept: z.boolean() });
export const friendBlockSchema = z.object({ code: friendCode, block: z.boolean() });
export const directMessageSchema = z.object({ text: line(MAX_DM_CHARS).refine((text) => text.length > 0) });
export const roomInviteSchema = z.object({
  code: friendCode,
  room: z.string().regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`)),
});
export const friendProfileSchema = hostSchema;
/** Paging a conversation: before an id for older messages, after one for a poll. */
export const threadQuery = z.object({
  before: z.coerce.number().int().min(1).optional(),
  after: z.coerce.number().int().min(0).optional(),
});
