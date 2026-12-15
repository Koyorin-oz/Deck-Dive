import { inviteToRoom } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok, playerToken, readJson } from "@/lib/server/http";
import { allow, limits } from "@/lib/server/ratelimit";
import { roomInviteSchema } from "@/lib/server/schemas";

/** Invites a friend to the room you are in. Your seat token in the header proves you are in it. */
export async function POST(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: true });
    if (!guard.ok) return guard.response;
    const body = roomInviteSchema.safeParse(await readJson(request, 2048));
    if (!body.success) return fail("bad_request", 400);
    if (!(await allow(limits.roomInvite(guard.account.id)))) return fail("rate_limited", 429);
    return ok(await inviteToRoom(guard.account.id, body.data.code, body.data.room, playerToken(request)));
  });
}
