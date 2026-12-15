import { noteVisit } from "@/lib/server/admin";
import { inbox } from "@/lib/server/friends";
import { signedIn } from "@/lib/server/guard";
import { handle, ok } from "@/lib/server/http";

/** Polled by every signed-in page: unread messages, requests and room invites. Keeps you shown online. */
export async function GET(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: false });
    if (!guard.ok) return guard.response;
    await noteVisit(guard.account.id, request);
    return ok(await inbox(guard.account.id));
  });
}
