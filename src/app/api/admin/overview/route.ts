import { adminOverview, isAdmin } from "@/lib/server/admin";
import { signedIn } from "@/lib/server/guard";
import { fail, handle, ok } from "@/lib/server/http";

/** The owner's dashboard. Anyone else gets the same 404 as a page that does not exist. */
export async function GET(request: Request) {
  return handle(async () => {
    const guard = await signedIn(request, { write: false });
    if (!guard.ok) return guard.response;
    if (!isAdmin(guard.account)) return fail("not_found", 404);
    return ok(await adminOverview());
  });
}
