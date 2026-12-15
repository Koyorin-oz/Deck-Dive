import { crossSite, fail, handle, ok, playerToken } from "@/lib/server/http";
import { admitDive } from "@/lib/server/plans";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { normalizeCode, rematch } from "@/lib/server/store";

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/rematch">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    // A rematch reuses the decks already uploaded: it takes an account but no upload of the day.
    const admission = await admitDive(0);
    if (!admission.ok) return admission.response;
    if (!(await allow(limits.createRoom(clientKey(request))))) return fail("rate_limited", 429);
    const { code } = await ctx.params;
    return ok(await rematch(normalizeCode(code), playerToken(request), admission.account?.id));
  });
}
