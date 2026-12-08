import { hostSchema } from "@/lib/server/schemas";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { joinRoom, normalizeCode } from "@/lib/server/store";

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/join">) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    const body = hostSchema.safeParse(await readJson(request, 2000));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.join(clientKey(request))))) return fail("rate_limited", 429);

    const { code } = await ctx.params;
    return ok(await joinRoom(normalizeCode(code), body.data.name, body.data.avatar));
  });
}
