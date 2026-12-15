import "server-only";
import { DAILY_QUESTIONS, GEM_TIER, type DailyAnswer, type DailyPrompt } from "@/lib/game/daily";
import { normalizeAnswer } from "@/lib/game/match";
import type { AiConfig } from "./ai";

const CALL_TIMEOUT_MS = 25_000;
const MIN_ANSWERS = 6;
const MAX_ANSWERS = 160;

const IDEAS_PROMPT = `You write the prompts of a daily trivia game where players type one answer to "Name a ..." prompts, and rarer right answers score more.

Rules:
- International general knowledge, for players from any country: world geography, history, science, nature, sport, food, art, literature, film, music, languages, global brands. No country dominates: at most one of the seven prompts is about a single country, and the set spans several continents. Not school-level obvious, not expert-only: an educated adult anywhere in the world has to think.
- Every prompt has a closed set of 6 to 150 right answers that can be listed completely and checked: countries bordering Germany, Seven Wonders of the Ancient World, official languages of the UN, chemical elements, moons of Jupiter, hosts of the FIFA World Cup before 2000...
- The answer set never changes over time: no current officeholders, rankings, records or "the latest".
- Each prompt starts with "Name a", "Name an" or "Name one of the" and is at most 90 characters.
- "fr" is a natural French translation, starting with "Cite".
- The seven prompts cover seven different topics, and none repeats a prompt from the list of recent ones.

Reply with JSON only: {"prompts":[{"en":"Name a ...","fr":"Cite ..."}]}`;

const ANSWERS_PROMPT = `You write the answer key of one prompt of a daily trivia game. Players type one answer; the rarer a right answer, the more it scores.

List every right answer, and only right answers. For each:
- "forms": the answer as it should be written first, then other accepted forms: the common short form, the French name when it differs ("Germany" then "Allemagne"). At most 4 forms. No notes, no brackets.
- "tier", by how many players around the world would think of it:
  0: the first answers almost everyone gives.
  1: well known, a common second thought.
  2: takes some thought.
  3: right but few people would say it.
  4: exactly one answer, the gem: rare, and satisfying to find.

Reply with JSON only: {"answers":[{"forms":["..."],"tier":0}]}`;

function json(content: string): unknown {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(content.slice(start, end + 1));
  } catch {
    return null;
  }
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** The prompts a model proposed, with anything malformed or repeated dropped. */
export function parseIdeas(content: string, recent: readonly string[] = []): { en: string; fr: string }[] {
  const list = (json(content) as { prompts?: unknown } | null)?.prompts;
  if (!Array.isArray(list)) return [];
  const seen = new Set(recent.map(normalizeAnswer));
  const out: { en: string; fr: string }[] = [];
  for (const item of list as { en?: unknown; fr?: unknown }[]) {
    const en = clean(item?.en, 120);
    const fr = clean(item?.fr, 140);
    const key = normalizeAnswer(en);
    if (en.length < 12 || fr.length < 12 || seen.has(key)) continue;
    seen.add(key);
    out.push({ en, fr });
  }
  return out;
}

/**
 * An answer key a model wrote, made playable: no duplicate answers, tiers
 * within range, and exactly one gem. Null when it is too thin to play.
 */
export function parseAnswers(content: string): DailyAnswer[] | null {
  const list = (json(content) as { answers?: unknown } | null)?.answers;
  if (!Array.isArray(list)) return null;
  const taken = new Set<string>();
  const answers: DailyAnswer[] = [];
  for (const item of list.slice(0, MAX_ANSWERS) as { forms?: unknown; tier?: unknown }[]) {
    const forms = (Array.isArray(item?.forms) ? item.forms : [])
      .map((form) => clean(form, 60))
      .filter((form) => form !== "" && !taken.has(normalizeAnswer(form)))
      .slice(0, 4);
    const tier = typeof item?.tier === "number" && Number.isInteger(item.tier) ? item.tier : -1;
    if (forms.length === 0 || tier < 0 || tier > GEM_TIER) continue;
    for (const form of forms) taken.add(normalizeAnswer(form));
    answers.push({ forms, tier });
  }
  if (answers.length < MIN_ANSWERS || !answers.some((a) => a.tier === 0)) return null;

  const gems = answers.filter((a) => a.tier === GEM_TIER);
  if (gems.length === 0) {
    const rarest = answers.reduce((best, a) => (a.tier > best.tier ? a : best));
    rarest.tier = GEM_TIER;
  }
  for (const extra of gems.slice(1)) extra.tier = GEM_TIER - 1;
  return answers;
}

async function call(config: AiConfig, system: string, user: string, maxTokens: number): Promise<string> {
  for (const model of config.models.slice(0, 2)) {
    try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
        body: JSON.stringify({
          model,
          temperature: 0.7,
          max_completion_tokens: maxTokens,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content === "string") return content;
      throw new Error("empty completion");
    } catch (error) {
      console.warn(`[daily] ${model} failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
  return "";
}

/** As many of the day's prompts as the model got right, up to seven. Never throws. */
export async function generateDailyPrompts(config: AiConfig, recent: readonly string[]): Promise<DailyPrompt[]> {
  const ideas = parseIdeas(
    await call(
      config,
      IDEAS_PROMPT,
      `Write ${DAILY_QUESTIONS + 3} prompts.\n\nRecent prompts, do not repeat them:\n${recent.map((p) => `- ${p}`).join("\n") || "- none"}`,
      4000,
    ),
    recent,
  );
  const keyed = await Promise.all(
    ideas.slice(0, DAILY_QUESTIONS + 3).map(async (idea) => {
      const answers = parseAnswers(await call(config, ANSWERS_PROMPT, `Prompt: ${idea.en}`, 9000));
      return answers ? { ...idea, answers } : null;
    }),
  );
  return keyed.filter((prompt): prompt is DailyPrompt => prompt !== null).slice(0, DAILY_QUESTIONS);
}
