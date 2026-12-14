import { accountForEmail, spendLoginToken, startSession } from "@/lib/server/auth";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { verifySchema } from "@/lib/server/schemas";

/**
 * Spends a sign-in link. A POST from the page the link opens, not the GET of
 * the link itself: mail scanners open links, and must not burn them.
 */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!(await allow(limits.signIn(clientKey(request))))) return fail("rate_limited", 429);
    const json = await readJson(request, 1024);
    if (json === null) return fail("too_large", 413);
    const body = verifySchema.safeParse(json);
    if (!body.success) return fail("bad_request", 400);
    const email = await spendLoginToken(body.data.token);
    if (!email) return fail("link_expired", 410);
    await startSession(await accountForEmail(email));
    return ok({ ok: true });
  });
}
