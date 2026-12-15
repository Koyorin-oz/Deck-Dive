export type Plan = "free" | "pro";

/**
 * PowerPoint files a Free account can upload per day: a dive on 3 decks uses 3.
 * Starter packs, rematches, joining someone's room and the Daily Dive use none.
 */
export const FREE_UPLOADS_PER_DAY = 7;

/**
 * Fair use on Pro: past this many AI-written dives in a day, a Pro account's
 * next dives use the offline generator. Never shown as a limit; it only caps
 * the model bill of a scripted account.
 */
export const PRO_AI_DIVES_PER_DAY = 6;

/** Monthly price, in US cents. */
export const PRO_PRICE_CENTS = 399;

export interface PlanLimits {
  decks: number;
  questionCounts: readonly number[];
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { decks: 5, questionCounts: [5, 10, 15, 20] },
  pro: { decks: 10, questionCounts: [5, 10, 15, 20, 25, 30] },
};

/** What an account has done since midnight in Paris. */
export interface DayUsage {
  /** PowerPoint files uploaded to open dives. */
  uploads: number;
  /** Dives on uploaded decks whose questions the model wrote. */
  aiDives: number;
}

/** Uploads left today: null on Pro, which has no daily count. */
export function uploadsLeft(plan: Plan, uploads: number): number | null {
  return plan === "pro" ? null : Math.max(0, FREE_UPLOADS_PER_DAY - uploads);
}

export type UploadAdmission = { allowed: true; ai: boolean } | { allowed: false; left: number };

/** Whether a dive on `decks` uploaded files fits in today's plan, and whether it may call the model. */
export function admitUploads(plan: Plan, usage: DayUsage, decks: number): UploadAdmission {
  if (plan === "pro") return { allowed: true, ai: decks === 0 || usage.aiDives < PRO_AI_DIVES_PER_DAY };
  const left = uploadsLeft(plan, usage.uploads) ?? 0;
  return decks <= left ? { allowed: true, ai: true } : { allowed: false, left };
}

export function formatPrice(cents: number, locale: "fr" | "en"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}
