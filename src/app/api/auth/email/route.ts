import { createLoginToken, normalizeEmail, safeNext } from "@/lib/server/auth";
import { hasSharedStorage } from "@/lib/server/db";
import { emailConfigured, sendLoginEmail } from "@/lib/server/email";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { loginEmailSchema } from "@/lib/server/schemas";
import { signInMethods } from "@/lib/server/sign-in";
import { siteOrigin } from "@/lib/server/site";

/** Emails a one-time sign-in link. Signing in for the first time opens the account. */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!hasSharedStorage()) return fail("no_database", 503);
    if (!signInMethods().email) return fail("email_failed", 503);
    const json = await readJson(request, 2048);
    if (json === null) return fail("too_large", 413);
    const body = loginEmailSchema.safeParse(json);
    if (!body.success) return fail("bad_request", 400);
    const email = normalizeEmail(body.data.email);
    // The limits protect inboxes and the mail quota; a local copy sends nothing.
    if (emailConfigured() && !(await allow(limits.loginEmail(clientKey(request), email)))) {
      return fail("rate_limited", 429);
    }

    const token = await createLoginToken(email);
    const next = encodeURIComponent(safeNext(body.data.next));
    const link = `${siteOrigin(request)}/login/verify?token=${token}&next=${next}`;
    if (!(await sendLoginEmail(email, link, body.data.lang))) return fail("email_failed", 502);
    // A local copy has no mail provider: hand the link to the page so it can be opened at once.
    return ok({ sent: true, devLink: emailConfigured() ? null : link });
  });
}
