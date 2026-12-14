import { DAILY_SECONDS, dailyNumber } from "@/lib/game/daily";
import { dailyDeck, dailyQuestion } from "@/lib/questions/daily";
import { dailySet } from "@/lib/server/daily";
import { hasSharedStorage } from "@/lib/server/db";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { dailySchema } from "@/lib/server/schemas";
import { createRoom } from "@/lib/server/store";

// The first diver of the day may wait for the model to write the dive.
export const maxDuration = 60;

/** Opens today's Daily Dive for one diver. A second one the same day is refused. */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!hasSharedStorage()) return fail("no_database", 503);
    const json = await readJson(request, 4096);
    if (json === null) return fail("too_large", 413);
    const body = dailySchema.safeParse(json);
    if (!body.success) return fail("bad_request", 400);
    const { host, lang, diver } = body.data;
    if (!(await allow(limits.createRoom(clientKey(request))))) return fail("rate_limited", 429);

    const day = dailyNumber(Date.now());
    const questions = (await dailySet(day)).map((prompt, slot) => dailyQuestion(prompt, day, slot, lang));
    const credentials = await createRoom({
      decks: [dailyDeck(day, lang)],
      questions,
      pool: questions,
      generator: "sample",
      secondsPerQuestion: DAILY_SECONDS,
      host,
      daily: { day, diver },
    });
    return ok({ ...credentials, day });
  });
}
