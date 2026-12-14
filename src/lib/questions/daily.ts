import { DAILY_QUESTIONS, type DailyPrompt } from "@/lib/game/daily";
import { mulberry32, shuffle } from "@/lib/game/pick";
import type { DeckInfo, Question } from "@/lib/game/types";
import { normalizeAnswer } from "@/lib/game/match";
import { DAILY_BANK } from "./daily-bank";

type Lang = "fr" | "en";

/** Prompts from the hand-written bank: a different handful each day, skipping any already in the set. */
export function bankPrompts(day: number, count: number, taken: readonly DailyPrompt[] = []): DailyPrompt[] {
  const used = new Set(taken.map((p) => normalizeAnswer(p.en)));
  return shuffle(DAILY_BANK, mulberry32(0xda11 + day))
    .filter((p) => !used.has(normalizeAnswer(p.en)))
    .slice(0, count);
}

/** Tops a set up to seven prompts with bank ones. */
export function completeSet(day: number, prompts: DailyPrompt[]): DailyPrompt[] {
  const kept = prompts.slice(0, DAILY_QUESTIONS);
  return [...kept, ...bankPrompts(day, DAILY_QUESTIONS - kept.length, kept)];
}

/**
 * A daily prompt as a question of the room. The gem comes first, so it is the
 * answer the reveal shows; the explanation lists the answers most people gave.
 */
export function dailyQuestion(prompt: DailyPrompt, day: number, slot: number, lang: Lang): Question {
  const ordered = [...prompt.answers].sort((a, b) => b.tier - a.tier);
  const accept: string[] = [];
  const tiers: number[] = [];
  for (const answer of ordered) {
    for (const form of answer.forms) {
      accept.push(form);
      tiers.push(answer.tier);
    }
  }
  const common = prompt.answers
    .filter((a) => a.tier === 0)
    .slice(0, 4)
    .map((a) => a.forms[0]);
  return {
    id: `daily-${day}-${slot}`,
    type: "open",
    prompt: prompt[lang],
    options: [],
    answer: -1,
    accept,
    tiers,
    explanation: common.join(", "),
    source: null,
  };
}

export function dailyDeck(day: number, lang: Lang): DeckInfo {
  return { name: lang === "fr" ? `Plongée du jour #${day}` : `Daily Dive #${day}`, slides: 0 };
}
