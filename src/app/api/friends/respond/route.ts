import { respond } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { friendRespondSchema } from "@/lib/server/schemas";

/** Accepts or declines a friend request. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = friendRespondSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.friendWrite(guard.account.id)))) return fail("rate_limited", 429);
    await respond(guard.account.id, body.data.code, body.data.accept);
    return ok({ ok: true });
  });
}
