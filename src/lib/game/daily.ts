import { judge, normalizeAnswer } from "./match";
import type { Verdict } from "./types";

/**
 * The Daily Dive: the same seven questions for everyone, once a day. Each
 * question takes many right answers, and the rarer the answer, the deeper it
 * sends you.
 */
export const DAILY_QUESTIONS = 7;
export const DAILY_SECONDS = 25;
/** The day turns at midnight in Paris, for every diver wherever they are. */
export const DAILY_TIME_ZONE = "Europe/Paris";
/** The calendar day, in Paris, of Daily Dive #1. */
const FIRST_DAY = Date.UTC(2026, 11, 14);
const DAY_MS = 86_400_000;

/** Points per rarity tier: everyone thinks of it, most people, some thought, few would say it, the gem. */
export const TIER_POINTS = [10, 30, 60, 85, 100] as const;
export const GEM_TIER = TIER_POINTS.length - 1;

export interface DailyAnswer {
  /** The answer as it should be written, then every other accepted form (translation, short form). */
  forms: string[];
  tier: number;
}

export interface DailyPrompt {
  en: string;
  fr: string;
  answers: DailyAnswer[];
}

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DAILY_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});

/** The wall clock in Paris at `ms`, read as if it were UTC. */
function parisWallClock(ms: number): number {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(ms))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function parisMidnight(ms: number): number {
  const wall = parisWallClock(ms);
  return wall - (wall % DAY_MS);
}

/** The number of the Daily Dive running at `ms`, from 1. */
export function dailyNumber(ms: number): number {
  return Math.round((parisMidnight(ms) - FIRST_DAY) / DAY_MS) + 1;
}

/** The instant a Paris wall-clock time happens, for a wall time near `ms`. */
function wallToInstant(wall: number, ms: number): number {
  // Paris is ahead of UTC by an offset that moves twice a year: settle it at the target itself.
  let at = wall - (parisWallClock(ms) - Math.floor(ms / 1000) * 1000);
  at = wall - (parisWallClock(at) - at);
  return at;
}

/** When the next Daily Dive opens, in ms. */
export function nextDailyAt(ms: number): number {
  return wallToInstant(parisMidnight(ms) + DAY_MS, ms);
}

/** When the Daily Dive running at `ms` opened, in ms: also when the dives of the day are counted from. */
export function dailyStartAt(ms: number): number {
  return wallToInstant(parisMidnight(ms), ms);
}

/**
 * Judges a typed answer against a tiered answer list. An exact match wins
 * over a typo of another answer: "Iowa" is Iowa, never a slip for "Ohio".
 */
export function judgeTiered(
  input: string,
  accept: readonly string[],
  tiers: readonly number[],
): { verdict: Verdict; tier: number | null } {
  const typed = normalizeAnswer(input);
  const exact = accept.findIndex((form) => normalizeAnswer(form) === typed);
  if (typed !== "" && exact >= 0) return { verdict: "correct", tier: tiers[exact] ?? 0 };
  const { verdict, matched } = judge(input, accept);
  if (verdict !== "correct" || matched === null) return { verdict, tier: null };
  return { verdict, tier: tiers[accept.indexOf(matched)] ?? 0 };
}

export function tierPoints(tier: number): number {
  return TIER_POINTS[Math.min(GEM_TIER, Math.max(0, tier))];
}

/** The tier a number of points stands for, or null for a miss. */
export function tierOfPoints(points: number): number | null {
  if (points <= 0) return null;
  let tier = 0;
  TIER_POINTS.forEach((value, index) => {
    if (points >= value) tier = index;
  });
  return tier;
}

const EMOJI = ["🟦", "🟩", "🟨", "🟧", "💎"];

/** The lines a diver pastes to show their dive without giving any answer away. */
export function shareText(input: { day: number; depth: number; rounds: number[]; url: string; locale: "fr" | "en" }): string {
  const depth = new Intl.NumberFormat(input.locale === "fr" ? "fr-FR" : "en-US").format(input.depth);
  const marks = input.rounds.map((points) => {
    const tier = tierOfPoints(points);
    return tier === null ? "⬛" : EMOJI[tier];
  });
  return [`DeckDive #${input.day} 🦑 -${depth} m`, marks.join(""), input.url].join("\n");
}
