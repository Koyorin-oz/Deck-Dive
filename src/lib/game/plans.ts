export type Plan = "free" | "pro";

/** Dives a Free account can open per day. Joining someone's room and the Daily Dive are free of charge. */
export const FREE_DIVES_PER_DAY = 3;

/**
 * Fair use on Pro: past this many AI-written dives in a day, a Pro account's
 * next dives use the offline generator. Never shown as a limit; it only caps
 * the model bill of a scripted account.
 */
export const PRO_AI_DIVES_PER_DAY = 15;

/** Monthly price, in US cents. */
export const PRO_PRICE_CENTS = 499;

export interface PlanLimits {
  decks: number;
  questionCounts: readonly number[];
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { decks: 5, questionCounts: [5, 10, 15, 20] },
  pro: { decks: 10, questionCounts: [5, 10, 15, 20, 25, 30] },
};

export function formatPrice(cents: number, locale: "fr" | "en"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}
