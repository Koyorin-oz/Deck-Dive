import { sendRequest } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { friendTargetSchema } from "@/lib/server/schemas";

/** Asks someone to be friends, by their friend code. Asking someone who asked you accepts. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = friendTargetSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.friendRequest(guard.account.id, clientKey(request))))) return fail("rate_limited", 429);
    return ok(await sendRequest(guard.account.id, body.data.code));
  });
}
