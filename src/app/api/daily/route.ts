import { DAILY_SECONDS, dailyNumber } from "@/lib/game/daily";
import { dailyDeck, dailyQuestion } from "@/lib/questions/daily";
import { currentAccount } from "@/lib/server/auth";
import { dailySet, pastDailySet } from "@/lib/server/daily";
import { hasSharedStorage } from "@/lib/server/db";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { dailySchema } from "@/lib/server/schemas";
import { createRoom } from "@/lib/server/store";

// The first diver of the day may wait for the model to write the dive.
export const maxDuration = 60;

/**
 * Opens today's Daily Dive for one diver, or a past day for a Pro. A second
 * dive on the same day is refused, per browser and, when signed in, per account.
 */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!hasSharedStorage()) return fail("no_database", 503);
    const json = await readJson(request, 4096);
    if (json === null) return fail("too_large", 413);
    const body = dailySchema.safeParse(json);
    if (!body.success) return fail("bad_request", 400);
    const { host, lang, diver } = body.data;
    const today = dailyNumber(Date.now());
    const day = body.data.day ?? today;
    if (day > today) return fail("bad_request", 400);
    const account = await currentAccount();
    if (day < today && account?.plan !== "pro") return fail("pro_only", 403);
    if (!(await allow(limits.createRoom(clientKey(request))))) return fail("rate_limited", 429);

    const prompts = day === today ? await dailySet(day) : await pastDailySet(day);
    const questions = prompts.map((prompt, slot) => dailyQuestion(prompt, day, slot, lang));
    const credentials = await createRoom({
      decks: [dailyDeck(day, lang)],
      questions,
      pool: questions,
      generator: "sample",
      secondsPerQuestion: DAILY_SECONDS,
      host,
      daily: { day, diver },
      userId: account?.id,
    });
    return ok({ ...credentials, day });
  });
}
