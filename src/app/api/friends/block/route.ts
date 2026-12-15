import { setBlock } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { friendBlockSchema } from "@/lib/server/schemas";

/** Blocks someone, or lifts a block. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = friendBlockSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.friendWrite(guard.account.id)))) return fail("rate_limited", 429);
    await setBlock(guard.account.id, body.data.code, body.data.block);
    return ok({ ok: true });
  });
}
