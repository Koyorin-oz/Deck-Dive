import "server-only";
import Stripe from "stripe";
import type { Account } from "./auth";
import { sql } from "./db";

let client: Stripe | null = null;

function stripe(): Stripe {
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY?.trim() ?? "");
  return client;
}

/** Pro can be bought only with a secret key, a monthly price and a webhook secret. */
export function billingConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_PRICE_ID?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim(),
  );
}

async function customerFor(account: Account): Promise<string> {
  const rows = await sql<{ stripe_customer: string | null }>(`select stripe_customer from users where id = $1`, [
    account.id,
  ]);
  const existing = rows[0]?.stripe_customer;
  if (existing) return existing;
  const customer = await stripe().customers.create({ email: account.email, metadata: { user_id: account.id } });
  await sql(`update users set stripe_customer = $2 where id = $1 and stripe_customer is null`, [account.id, customer.id]);
  return customer.id;
}

/** A Stripe Checkout page for the monthly Pro subscription. */
export async function checkoutUrl(account: Account, origin: string, lang: "fr" | "en"): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: await customerFor(account),
    client_reference_id: account.id,
    line_items: [{ price: process.env.STRIPE_PRICE_ID!.trim(), quantity: 1 }],
    subscription_data: { metadata: { user_id: account.id } },
    allow_promotion_codes: true,
    locale: lang,
    success_url: `${origin}/pro?status=welcome`,
    cancel_url: `${origin}/pro`,
  });
  if (!session.url) throw new Error("Stripe returned no checkout URL");
  return session.url;
}

/** Stripe's own page to change the card, see invoices or cancel. */
export async function portalUrl(account: Account, origin: string, lang: "fr" | "en"): Promise<string> {
  const session = await stripe().billingPortal.sessions.create({
    customer: await customerFor(account),
    return_url: `${origin}/pro`,
    locale: lang,
  });
  return session.url;
}

/** Statuses that keep Pro on. A failed renewal (past_due) keeps it while Stripe retries the card. */
const LIVE = new Set<Stripe.Subscription.Status>(["active", "trialing", "past_due"]);
/** Pro outlives the paid period by a day, so a renewal a little late does not cut anyone off. */
const GRACE_S = 86_400;

export function planFromSubscription(subscription: Stripe.Subscription): { plan: "free" | "pro"; until: number | null } {
  // A paused subscription stays "active" while Stripe stops billing it.
  if (!LIVE.has(subscription.status) || subscription.pause_collection) return { plan: "free", until: null };
  const ends = subscription.items.data.map((item) => item.current_period_end).filter((end) => typeof end === "number");
  return { plan: "pro", until: ends.length > 0 ? (Math.max(...ends) + GRACE_S) * 1000 : null };
}

async function applySubscription(subscription: Stripe.Subscription): Promise<void> {
  const customer = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const { plan, until } = planFromSubscription(subscription);
  await sql(
    `update users set plan = $3, pro_until = case when $4::float8 is null then null else to_timestamp($4::float8 / 1000) end,
                      stripe_subscription = $2
      where stripe_customer = $1 or id = $5`,
    [customer, subscription.id, plan, until, subscription.metadata?.user_id ?? null],
  );
}

/** Checks a webhook's signature and applies it. Returns false when the signature is wrong. */
export async function handleWebhook(payload: string, signature: string): Promise<boolean> {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(payload, signature, process.env.STRIPE_WEBHOOK_SECRET!.trim());
  } catch {
    return false;
  }
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
      if (session.client_reference_id && customer) {
        await sql(`update users set stripe_customer = $2 where id = $1 and stripe_customer is null`, [
          session.client_reference_id,
          customer,
        ]);
      }
      if (typeof session.subscription === "string") {
        await applySubscription(await stripe().subscriptions.retrieve(session.subscription));
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      // Events can arrive out of order: read the subscription as it is now, not as the event saw it.
      await applySubscription(await stripe().subscriptions.retrieve(event.data.object.id));
      break;
  }
  return true;
}
