import { z } from "zod";
import { currentAccount } from "@/lib/server/auth";
import { billingConfigured, checkoutUrl, portalUrl } from "@/lib/server/billing";
import { crossSite, fail, handle, ok, readJson } from "@/lib/server/http";
import { siteOrigin } from "@/lib/server/site";

const bodySchema = z.object({ lang: z.enum(["fr", "en"]) });

/** Opens Stripe Checkout for Pro, or the billing portal for someone already on it. */
export async function POST(request: Request) {
  return handle(async () => {
    if (crossSite(request)) return fail("cross_site", 403);
    if (!billingConfigured()) return fail("billing_unavailable", 503);
    const account = await currentAccount();
    if (!account) return fail("need_account", 401);
    const body = bodySchema.safeParse(await readJson(request, 512));
    if (!body.success) return fail("bad_request", 400);
    const origin = siteOrigin(request);
    const url =
      account.plan === "pro"
        ? await portalUrl(account, origin, body.data.lang)
        : await checkoutUrl(account, origin, body.data.lang);
    return ok({ url });
  });
}
