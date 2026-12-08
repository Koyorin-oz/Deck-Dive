import { fail, handle, ok, playerToken } from "@/lib/server/http";
import { getState, normalizeCode } from "@/lib/server/store";

export async function GET(request: Request, ctx: RouteContext<"/api/rooms/[code]">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const state = await getState(normalizeCode(code), playerToken(request));
    return state ? ok(state) : fail("not_found", 404);
  });
}
