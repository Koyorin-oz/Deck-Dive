import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ sql: vi.fn(async () => []), hasSharedStorage: () => true }));

const { safeNext, toAccount } = await import("@/lib/server/auth");
const { planFromSubscription } = await import("@/lib/server/billing");
const { dailyStartAt, nextDailyAt } = await import("@/lib/game/daily");

function subscription(status: Stripe.Subscription.Status, ends: (number | undefined)[]): Stripe.Subscription {
  return {
    status,
    items: { data: ends.map((current_period_end) => ({ current_period_end })) },
  } as unknown as Stripe.Subscription;
}

describe("planFromSubscription", () => {
  const end = Date.UTC(2027, 0, 14) / 1000;
  const day = 86_400_000;

  it("keeps Pro on while the subscription is live, a day past the paid period", () => {
    for (const status of ["active", "trialing", "past_due"] as const) {
      expect(planFromSubscription(subscription(status, [end]))).toEqual({ plan: "pro", until: end * 1000 + day });
    }
  });

  it("takes the latest period end among the items", () => {
    expect(planFromSubscription(subscription("active", [end - 3600, end, end - 60])).until).toBe(end * 1000 + day);
  });

  it("gives Pro with no end when Stripe sends no period", () => {
    expect(planFromSubscription(subscription("active", []))).toEqual({ plan: "pro", until: null });
    expect(planFromSubscription(subscription("active", [undefined]))).toEqual({ plan: "pro", until: null });
  });

  it("drops to Free once the subscription is over or never paid", () => {
    for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"] as const) {
      expect(planFromSubscription(subscription(status, [end]))).toEqual({ plan: "free", until: null });
    }
  });

  it("drops to Free while billing is paused, though Stripe still says active", () => {
    const paused = { ...subscription("active", [end]), pause_collection: { behavior: "void" } } as unknown as Stripe.Subscription;
    expect(planFromSubscription(paused)).toEqual({ plan: "free", until: null });
  });
});

describe("toAccount", () => {
  const now = Date.UTC(2026, 11, 14, 12);
  const row = { id: "u1", email: "a@b.c", name: "Lina", plan: "free", pro_until_ms: null, stripe_customer: null };

  it("reads a Free account with no billing", () => {
    expect(toAccount(row, now)).toEqual({ id: "u1", email: "a@b.c", name: "Lina", plan: "free", proUntil: null, billing: false });
  });

  it("is Pro until the paid period ends, and Free after", () => {
    const until = now + 60_000;
    expect(toAccount({ ...row, plan: "pro", pro_until_ms: until }, now)).toMatchObject({ plan: "pro", proUntil: until });
    expect(toAccount({ ...row, plan: "pro", pro_until_ms: until }, until + 1)).toMatchObject({ plan: "free", proUntil: until });
  });

  it("is Pro with no end date, and reads ms sent as text by the driver", () => {
    expect(toAccount({ ...row, plan: "pro" }, now).plan).toBe("pro");
    const until = now + 1000;
    const fromText = toAccount({ ...row, plan: "pro", pro_until_ms: String(until) as unknown as number }, now);
    expect(fromText.proUntil).toBe(until);
  });

  it("opens the billing portal only with a Stripe customer", () => {
    expect(toAccount({ ...row, stripe_customer: "cus_123" }, now).billing).toBe(true);
  });
});

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/new")).toBe("/new");
    expect(safeNext("/room/KRAKN?x=1#y")).toBe("/room/KRAKN?x=1#y");
    expect(safeNext("/")).toBe("/");
  });

  it("sends everything else home", () => {
    for (const next of [
      null,
      undefined,
      "",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "new",
      "/a b",
      "/tab\there",
      `/${"a".repeat(200)}`,
    ]) {
      expect(safeNext(next)).toBe("/");
    }
  });
});

describe("dailyStartAt", () => {
  it("is the last midnight in Paris, in winter and in summer", () => {
    expect(dailyStartAt(Date.UTC(2026, 11, 14, 20, 52))).toBe(Date.UTC(2026, 11, 13, 23, 0));
    expect(dailyStartAt(Date.UTC(2027, 6, 1, 10, 0))).toBe(Date.UTC(2027, 5, 30, 22, 0));
  });

  it("turns at midnight Paris time, not UTC", () => {
    expect(dailyStartAt(Date.UTC(2026, 11, 14, 22, 59, 59))).toBe(Date.UTC(2026, 11, 13, 23, 0));
    expect(dailyStartAt(Date.UTC(2026, 11, 14, 23, 0))).toBe(Date.UTC(2026, 11, 14, 23, 0));
    expect(dailyStartAt(Date.UTC(2026, 11, 14, 23, 0) - 1)).toBe(Date.UTC(2026, 11, 13, 23, 0));
  });

  it("counts the day the clocks go forward from its winter-time midnight", () => {
    // 28 March 2027: 02:00 CET becomes 03:00 CEST.
    const midnight = Date.UTC(2027, 2, 27, 23, 0);
    expect(dailyStartAt(Date.UTC(2027, 2, 28, 0, 30))).toBe(midnight);
    expect(dailyStartAt(Date.UTC(2027, 2, 28, 1, 30))).toBe(midnight);
    expect(dailyStartAt(Date.UTC(2027, 2, 28, 12, 0))).toBe(midnight);
    // That day is 23 hours long.
    expect(nextDailyAt(Date.UTC(2027, 2, 28, 12, 0)) - midnight).toBe(23 * 3_600_000);
  });

  it("counts the day the clocks go back from its summer-time midnight", () => {
    // 25 October 2026: 03:00 CEST becomes 02:00 CET.
    const midnight = Date.UTC(2026, 9, 24, 22, 0);
    expect(dailyStartAt(Date.UTC(2026, 9, 25, 0, 30))).toBe(midnight);
    expect(dailyStartAt(Date.UTC(2026, 9, 25, 1, 30))).toBe(midnight);
    expect(dailyStartAt(Date.UTC(2026, 9, 25, 12, 0))).toBe(midnight);
    expect(nextDailyAt(Date.UTC(2026, 9, 25, 12, 0)) - midnight).toBe(25 * 3_600_000);
  });

  it("is never later than the instant asked about, and less than a day before it", () => {
    for (let ms = Date.UTC(2027, 2, 26); ms < Date.UTC(2027, 2, 30); ms += 17 * 60_000) {
      const start = dailyStartAt(ms);
      expect(start).toBeLessThanOrEqual(ms);
      expect(ms - start).toBeLessThan(86_400_000);
    }
  });
});
