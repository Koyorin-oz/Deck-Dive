import { endSession } from "@/lib/server/auth";
import { crossSite, fail, handle, ok } from "@/lib/server/http";

export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    await endSession();
    return ok({ ok: true });
  });
}
