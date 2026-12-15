import { removeFriend } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { friendTargetSchema } from "@/lib/server/schemas";

/** Removes a friend, or takes back a request they have not answered. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = friendTargetSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.friendWrite(guard.account.id)))) return fail("rate_limited", 429);
    await removeFriend(guard.account.id, body.data.code);
    return ok({ ok: true });
  });
}
