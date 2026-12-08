import { handle, ok, playerToken } from "@/lib/server/http";
import { getReview, normalizeCode } from "@/lib/server/store";

export async function GET(request: Request, ctx: RouteContext<"/api/rooms/[code]/review">) {
  return handle(async () => {
    const { code } = await ctx.params;
    return ok(await getReview(normalizeCode(code), playerToken(request)));
  });
}
