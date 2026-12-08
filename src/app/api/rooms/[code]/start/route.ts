import { crossSite, fail, handle, ok, playerToken } from "@/lib/server/http";
import { normalizeCode, startGame } from "@/lib/server/store";

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/start">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const { code } = await ctx.params;
    return ok(await startGame(normalizeCode(code), playerToken(request)));
  });
}
