import "server-only";
import { dailyStartAt } from "@/lib/game/daily";
import type { NextResponse } from "next/server";
import {
  admitUploads,
  FREE_UPLOADS_PER_DAY,
  PLAN_LIMITS,
  uploadsLeft,
  type DayUsage,
  type Plan,
  type PlanLimits,
} from "@/lib/game/plans";
import { currentAccount, type Account } from "./auth";
import { sql } from "./db";
import { fail } from "./http";
import { accountsRequired } from "./sign-in";

export interface Quota {
  plan: Plan;
  /** PowerPoint files uploaded today. */
  used: number;
  /** Null on Pro: no limit to show. */
  limit: number | null;
  /** Uploads left today; null on Pro. */
  left: number | null;
}

/**
 * What an account opened since midnight in Paris, the day the Daily Dive also
 * turns. Starter dives, rematches and Daily Dives upload no deck, so their
 * rooms keep a deck_count of 0.
 */
export async function usageToday(userId: string, now = Date.now()): Promise<DayUsage> {
  const rows = await sql<{ uploads: number; ai: number }>(
    `select coalesce(sum(deck_count), 0)::int as uploads,
            count(*) filter (where deck_count > 0 and generator in ('ai', 'mixed'))::int as ai
       from rooms
      where user_id = $1 and daily_day is null and created_at >= to_timestamp($2::float8 / 1000)`,
    [userId, dailyStartAt(now)],
  );
  return { uploads: Number(rows[0]?.uploads ?? 0), aiDives: Number(rows[0]?.ai ?? 0) };
}

export async function quotaFor(account: Account): Promise<Quota> {
  const { uploads } = await usageToday(account.id);
  return {
    plan: account.plan,
    used: uploads,
    limit: account.plan === "pro" ? null : FREE_UPLOADS_PER_DAY,
    left: uploadsLeft(account.plan, uploads),
  };
}

export type Admission =
  | { ok: true; account: Account | null; limits: PlanLimits; ai: boolean }
  | { ok: false; response: NextResponse };

/**
 * The checks before opening a dive on `decks` uploaded PowerPoints: signed in,
 * and within the plan's daily uploads. A starter dive or a rematch passes 0 and
 * is never refused for the count. On a deployment with no way to sign in,
 * everyone gets the Free limits on size but no daily count.
 */
export async function admitDive(decks: number): Promise<Admission> {
  if (!accountsRequired()) return { ok: true, account: null, limits: PLAN_LIMITS.free, ai: true };
  const account = await currentAccount();
  if (!account) return { ok: false, response: fail("need_account", 401) };
  if (decks === 0) return { ok: true, account, limits: PLAN_LIMITS[account.plan], ai: true };
  const admission = admitUploads(account.plan, await usageToday(account.id), decks);
  if (!admission.allowed) {
    return { ok: false, response: fail("quota_reached", 403, { left: admission.left, limit: FREE_UPLOADS_PER_DAY }) };
  }
  return { ok: true, account, limits: PLAN_LIMITS[account.plan], ai: admission.ai };
}
