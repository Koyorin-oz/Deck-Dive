import { z } from "zod";
import { explainMisses } from "@/lib/server/explain";
import { crossSite, fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { normalizeCode } from "@/lib/server/store";

const explainSchema = z.object({
  index: z.number().int().min(0).max(100_000),
  lang: z.enum(["fr", "en"]),
});

/** "Why was I wrong?": an explanation of each of your wrong answers to one question, once it has been revealed. */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/explain">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = explainSchema.safeParse(await readJson(request, 512));
    if (!body.success) return fail("bad_request", 400);
    const token = playerToken(request);
    if (!token) return fail("not_player", 401);
    const caller = clientKey(request);
    if (!(await allow(limits.explain(caller)))) return fail("rate_limited", 429);
    const { code } = await ctx.params;
    const items = await explainMisses(normalizeCode(code), token, body.data.index, body.data.lang, caller);
    return ok({ items });
  });
}
