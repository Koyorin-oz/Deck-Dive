import "server-only";
import { MAX_POOL, POOL_FACTOR } from "@/lib/game/constants";
import type { DeckText, Generator, Question } from "@/lib/game/types";
import { aiConfig, generateWithAi } from "./ai";
import { generateOffline } from "./offline";
import { dedupeQuestions } from "./shape";

export const MIN_QUESTIONS = 3;

export interface Generated {
  pool: Question[];
  generator: Generator;
}

/**
 * Builds the question pool for a room: from the model when one is configured
 * and allowed, topped up (or replaced) by the offline generator otherwise.
 */
export async function generatePool(
  decks: DeckText[],
  questionCount: number,
  allowAi: boolean,
): Promise<Generated> {
  const target = Math.min(MAX_POOL, Math.ceil(questionCount * POOL_FACTOR));
  const config = allowAi ? aiConfig() : null;

  const fromAi = config ? dedupeQuestions(await generateWithAi(config, decks, target)).slice(0, target) : [];
  if (fromAi.length >= questionCount) return { pool: fromAi, generator: "ai" };

  const fromSlides = generateOffline(decks, target - fromAi.length);
  const pool = dedupeQuestions([...fromAi, ...fromSlides]);
  return {
    pool,
    generator: fromAi.length === 0 ? "offline" : fromSlides.length === 0 ? "ai" : "mixed",
  };
}
