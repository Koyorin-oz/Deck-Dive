import { listFriends } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { handle, ok } from "@/lib/server/http";

/** Your friend code, your friends with who is online, and the requests both ways. */
export async function GET(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: false });
    if (!guard.ok) return guard.response;
    return ok(await listFriends(guard.account.id));
  });
}
