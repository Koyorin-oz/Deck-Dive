import "server-only";
import { fallbackExplanation, type ExplainLang } from "@/lib/game/explain";
import type { Explanation, Question } from "@/lib/game/types";
import { aiConfig } from "@/lib/questions/ai";
import { explainKey, explainWithAi, type WrittenExplanation } from "@/lib/questions/explain-ai";
import { sql } from "./db";
import { allow, limits } from "./ratelimit";
import { missesToExplain } from "./store";

interface CachedRow {
  key: string;
  text: string;
  might_be_right: boolean;
}

/** One model call for every answer not in the cache yet, or nothing when there is no key, no budget or no reply. */
async function write(
  question: Question,
  attempts: string[],
  lang: ExplainLang,
  caller: string,
): Promise<(WrittenExplanation | null)[]> {
  const none = attempts.map(() => null);
  const config = aiConfig();
  if (!config || !(await allow(limits.explainAi(caller)))) return none;
  try {
    return await explainWithAi(config, question, attempts, lang);
  } catch (error) {
    // A status code or a timeout name: no key, no answer text.
    console.warn(`[explain] model call failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return none;
  }
}

/**
 * Why each of the caller's wrong answers to question `index` was wrong. Model
 * explanations are cached per question, answer and language; anything the
 * model could not write gets the fallback built from the answer key.
 */
export async function explainMisses(
  code: string,
  token: string | null,
  index: number,
  lang: ExplainLang,
  caller: string,
): Promise<Explanation[]> {
  const { question, attempts } = await missesToExplain(code, token, index);
  if (attempts.length === 0) return [];

  const keys = attempts.map((attempt) => explainKey(question.prompt, attempt, lang));
  const rows = await sql<CachedRow>(
    `select key, text, might_be_right from explanations where key = any($1::text[])`,
    [keys],
  );
  const cached = new Map(rows.map((row) => [row.key, row]));
  const found: (Explanation | null)[] = attempts.map((attempt, i) => {
    const row = cached.get(keys[i]);
    return row ? { attempt, text: row.text, mightBeRight: row.might_be_right, source: "ai" } : null;
  });

  const todo = attempts.flatMap((_, i) => (found[i] === null ? [i] : []));
  if (todo.length > 0) {
    const written = await write(question, todo.map((i) => attempts[i]), lang, caller);
    for (const [n, i] of todo.entries()) {
      const entry = written[n];
      if (!entry) continue;
      found[i] = { attempt: attempts[i], text: entry.text, mightBeRight: entry.mightBeRight, source: "ai" };
      await sql(
        `insert into explanations (key, lang, prompt, attempt, text, might_be_right)
         values ($1, $2, $3, $4, $5, $6) on conflict (key) do nothing`,
        [keys[i], lang, question.prompt, attempts[i], entry.text, entry.mightBeRight],
      );
      // Kept in the table for the owner to check: select prompt, attempt, text from explanations where might_be_right.
      if (entry.mightBeRight) console.info(`[explain] an answer was flagged as possibly right (${keys[i].slice(0, 12)})`);
    }
  }

  return attempts.map(
    (attempt, i) =>
      found[i] ?? { attempt, text: fallbackExplanation(question, attempt, lang), mightBeRight: false, source: "fallback" },
  );
}
