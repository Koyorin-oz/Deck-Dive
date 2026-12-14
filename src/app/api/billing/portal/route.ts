import { z } from "zod";
import { currentAccount } from "@/lib/server/auth";
import { billingConfigured, portalUrl } from "@/lib/server/billing";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { siteOrigin } from "@/lib/server/site";

const bodySchema = z.object({ lang: z.enum(["fr", "en"]) });

/** Stripe's billing portal: card, invoices, cancelling. Also open to a Pro that has lapsed. */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!billingConfigured()) return fail("billing_unavailable", 503);
    const account = await currentAccount();
    if (!account) return fail("need_account", 401);
    if (!account.billing) return fail("bad_request", 400);
    const body = bodySchema.safeParse(await readJson(request, 512));
    if (!body.success) return fail("bad_request", 400);
    return ok({ url: await portalUrl(account, siteOrigin(request), body.data.lang) });
  });
}
