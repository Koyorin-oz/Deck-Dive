import { updateProfile } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { friendProfileSchema } from "@/lib/server/schemas";

/** The name and creature your friends see. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = friendProfileSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.friendWrite(guard.account.id)))) return fail("rate_limited", 429);
    await updateProfile(guard.account.id, body.data.name, body.data.avatar);
    return ok({ ok: true });
  });
}
