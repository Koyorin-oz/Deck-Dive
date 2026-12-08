import { z } from "zod";
import { crossSite, fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { typedAnswer } from "@/lib/server/schemas";
import { normalizeCode, submitAnswer, type Submission } from "@/lib/server/store";

const answerSchema = z.object({
  qIndex: z.number().int().min(0).max(100_000),
  /** One of: an option picked, an answer typed, or a pass on a typed question. */
  choice: z.number().int().min(0).max(3).optional(),
  text: typedAnswer.optional(),
  pass: z.literal(true).optional(),
});

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/answer">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = answerSchema.safeParse(await readJson(request, 2000));
    if (!body.success) return fail("bad_request", 400);
    const { qIndex, choice, text, pass } = body.data;
    if ([choice, text, pass].filter((value) => value !== undefined).length !== 1) return fail("bad_request", 400);
    const submission: Submission =
      choice !== undefined ? { choice } : text !== undefined ? { text } : { pass: true };
    const { code } = await ctx.params;
    return ok(await submitAnswer(normalizeCode(code), playerToken(request), qIndex, submission));
  });
}
