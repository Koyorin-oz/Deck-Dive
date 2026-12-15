import { MAX_CREATE_BODY_BYTES, MAX_TOTAL_CHARS, QUESTION_COUNTS } from "@/lib/game/constants";
import { pickQuestions, shuffle } from "@/lib/game/pick";
import type { DeckInfo, Generator, Question } from "@/lib/game/types";
import { aiConfig } from "@/lib/questions/ai";
import { generatePool, MIN_QUESTIONS } from "@/lib/questions/generate";
import { dedupeQuestions } from "@/lib/questions/shape";
import { starterDeck, starterQuestions } from "@/lib/questions/starters";
import { hasSharedStorage } from "@/lib/server/db";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { admitDive } from "@/lib/server/plans";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { createSchema } from "@/lib/server/schemas";
import { createRoom } from "@/lib/server/store";

// Question generation waits on a model: allow it more than the default budget.
export const maxDuration = 60;

export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    // Better a clear refusal than a room the next request cannot find.
    if (!hasSharedStorage()) return fail("no_database", 503);
    const json = await readJson(request, MAX_CREATE_BODY_BYTES);
    if (json === null) return fail("too_large", 413);
    const body = createSchema.safeParse(json);
    if (!body.success) return fail("bad_request", 400);
    const input = body.data;
    const party = input.mode === "party";
    // A party has no set length: it gets the largest pool a dive can have.
    const wanted = party ? QUESTION_COUNTS[QUESTION_COUNTS.length - 1] : input.questionCount;

    // Every uploaded PowerPoint counts against the Free day, in a party too; starter packs never do.
    const uploads = input.starters ? 0 : (input.decks?.length ?? 0);
    const admission = await admitDive(uploads);
    if (!admission.ok) return admission.response;
    const plan = admission.limits;
    if (!party && !plan.questionCounts.includes(input.questionCount)) return fail("pro_only", 403);
    if ((input.decks?.length ?? 0) > plan.decks) return fail("pro_only", 403);

    const key = clientKey(request);
    if (!(await allow(limits.createRoom(key)))) return fail("rate_limited", 429);

    let pool: Question[];
    let generator: Generator;
    let decks: DeckInfo[];

    if (input.starters) {
      const ids = [...new Set(input.starters)];
      pool = dedupeQuestions(ids.flatMap((id) => starterQuestions(id, input.lang)));
      generator = "sample";
      decks = ids.map((id) => starterDeck(id, input.lang));
    } else {
      const texts = input.decks ?? [];
      if (texts.length === 0) return fail("bad_request", 400);
      const size = texts.reduce(
        (sum, deck) =>
          sum + deck.slides.reduce((s, slide) => s + slide.title.length + slide.notes.length + slide.lines.join("").length, 0),
        0,
      );
      if (size > MAX_TOTAL_CHARS) return fail("too_large", 413);

      // Over the model budget is not an error: the room falls back to offline questions.
      const allowAi = admission.ai && aiConfig() !== null && (await allow(limits.aiGeneration(key)));
      ({ pool, generator } = await generatePool(texts, wanted, allowAi));
      if (pool.length < MIN_QUESTIONS) return fail("not_enough_text", 422);
      decks = texts.map((deck) => ({ name: deck.name, slides: deck.slides.length }));
    }

    const questions = party ? shuffle(pool) : pickQuestions(pool, input.questionCount);
    const credentials = await createRoom({
      decks,
      uploads,
      questions,
      pool,
      generator,
      secondsPerQuestion: input.secondsPerQuestion,
      host: input.host,
      mode: input.mode,
      lives: input.lives,
      isPublic: input.isPublic,
      userId: admission.account?.id,
    });
    return ok({ ...credentials, generator, questionCount: questions.length });
  });
}
