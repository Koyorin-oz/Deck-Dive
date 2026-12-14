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
  SECONDS_OPTIONS,
} from "@/lib/game/constants";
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
