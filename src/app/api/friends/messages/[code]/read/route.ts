import { normalizeFriendCode } from "@/lib/game/friends";
import { markRead } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok } from "@/lib/server/http";

/** Marks a friend's messages read, invites included: after following an invite from a toast. */
export async function POST(request: Request, ctx: RouteContext<"/api/friends/messages/[code]/read">) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const code = normalizeFriendCode((await ctx.params).code);
    if (code === null) return fail("bad_request", 400);
    await markRead(guard.account.id, code);
    return ok({ ok: true });
  });
}
