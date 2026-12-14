import "server-only";
import type { DailyPrompt } from "@/lib/game/daily";
import { aiConfig } from "@/lib/questions/ai";
import { generateDailyPrompts } from "@/lib/questions/daily-ai";
import { completeSet } from "@/lib/questions/daily";
import { sql } from "./db";

/** Prompts of the last days, so the model does not serve the same one twice in a month. */
async function recentPrompts(day: number): Promise<string[]> {
  const rows = await sql<{ prompts: DailyPrompt[] }>(
    `select prompts from daily_sets where day between $1 and $2 order by day desc`,
    [day - 30, day - 1],
  );
  return rows.flatMap((row) => row.prompts.map((p) => p.en));
}

/**
 * The seven prompts of a day: written by the model the first time anyone asks
 * (or the evening before, from the cron), then kept, so everyone gets the same.
 */
export async function dailySet(day: number): Promise<DailyPrompt[]> {
  const stored = await sql<{ prompts: DailyPrompt[] }>(`select prompts from daily_sets where day = $1`, [day]);
  if (stored[0]) return stored[0].prompts;

  const config = aiConfig();
  const generated = config ? await generateDailyPrompts(config, await recentPrompts(day)) : [];
  const prompts = completeSet(day, generated);
  // Two first visitors at once both generate; the first one stored is the one everyone plays.
  await sql(`insert into daily_sets (day, source, prompts) values ($1, $2, $3::jsonb) on conflict (day) do nothing`, [
    day,
    generated.length > 0 ? "ai" : "bank",
    JSON.stringify(prompts),
  ]);
  const kept = await sql<{ prompts: DailyPrompt[] }>(`select prompts from daily_sets where day = $1`, [day]);
  return kept[0]?.prompts ?? prompts;
}

/** A past day, for the Pro archive: as it was played, or from the bank when nobody played it. Never a model call. */
export async function pastDailySet(day: number): Promise<DailyPrompt[]> {
  const stored = await sql<{ prompts: DailyPrompt[] }>(`select prompts from daily_sets where day = $1`, [day]);
  return stored[0]?.prompts ?? completeSet(day, []);
}
