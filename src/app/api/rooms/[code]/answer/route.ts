import { z } from "zod";
import { crossSite, fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { normalizeCode, submitAnswer } from "@/lib/server/store";

const answerSchema = z.object({
  qIndex: z.number().int().min(0).max(100),
  choice: z.number().int().min(0).max(3),
});

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/answer">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = answerSchema.safeParse(await readJson(request, 500));
    if (!body.success) return fail("bad_request", 400);
    const { code } = await ctx.params;
    return ok(
      await submitAnswer(normalizeCode(code), playerToken(request), body.data.qIndex, body.data.choice),
    );
  });
}
