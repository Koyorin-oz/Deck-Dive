import { z } from "zod";
import { crossSite, fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { typedAnswer } from "@/lib/server/schemas";
import { normalizeCode, setDraft } from "@/lib/server/store";

const draftSchema = z.object({
  qIndex: z.number().int().min(0).max(100_000),
  text: typedAnswer,
});

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/draft">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = draftSchema.safeParse(await readJson(request, 2000));
    if (!body.success) return fail("bad_request", 400);
    const { code } = await ctx.params;
    await setDraft(normalizeCode(code), playerToken(request), body.data.qIndex, body.data.text);
    return ok({ ok: true });
  });
}
