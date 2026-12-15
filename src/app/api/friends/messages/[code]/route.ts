import { normalizeFriendCode } from "@/lib/game/friends";
import { sendMessage, thread } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { directMessageSchema, threadQuery } from "@/lib/server/schemas";

/** A page of the conversation with a friend: `?before=` for older messages, `?after=` for new ones. */
export async function GET(request: Request, ctx: RouteContext<"/api/friends/messages/[code]">) {
  return handle(async () => {
    const guard = await signedIn(request, { write: false });
    if (!guard.ok) return guard.response;
    const code = normalizeFriendCode((await ctx.params).code);
    const query = threadQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (code === null || !query.success) return fail("bad_request", 400);
    return ok(await thread(guard.account.id, code, query.data));
  });
}

/** Sends a message to a friend. */
export async function POST(request: Request, ctx: RouteContext<"/api/friends/messages/[code]">) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const code = normalizeFriendCode((await ctx.params).code);
    const body = directMessageSchema.safeParse(await readJson(request, 4096));
    if (code === null || !body.success) return fail("bad_request", 400);
    if (!(await allow(limits.directMessage(guard.account.id)))) return fail("slow_down", 429);
    return ok({ message: await sendMessage(guard.account.id, code, body.data.text) });
  });
}
