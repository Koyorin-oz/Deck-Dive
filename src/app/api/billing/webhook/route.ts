import { billingConfigured, handleWebhook } from "@/lib/server/billing";
import { fail, handle, ok } from "@/lib/server/http";

/** Stripe's subscription events. Trusted only once their signature checks out. */
export async function POST(request: Request) {
  return handle(async () => {
    if (!billingConfigured()) return fail("billing_unavailable", 503);
    const signature = request.headers.get("stripe-signature");
    if (!signature) return fail("bad_request", 400);
    const payload = await request.text();
    if (payload.length > 1_000_000) return fail("too_large", 413);
    if (!(await handleWebhook(payload, signature))) return fail("bad_request", 400);
    return ok({ received: true });
  });
}
