import { z } from "zod";
import { crossSite, fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { chatLine } from "@/lib/server/schemas";
import { normalizeCode, postChat } from "@/lib/server/store";

const chatSchema = z.object({ text: chatLine.refine((text) => text.length > 0) });

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/chat">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = chatSchema.safeParse(await readJson(request, 4000));
    if (!body.success) return fail("bad_request", 400);
    const { code } = await ctx.params;
    return ok(await postChat(normalizeCode(code), playerToken(request), body.data.text));
  });
}
