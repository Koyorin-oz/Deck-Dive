import "server-only";
import { dailyStartAt } from "@/lib/game/daily";
import type { NextResponse } from "next/server";
import { FREE_DIVES_PER_DAY, PLAN_LIMITS, PRO_AI_DIVES_PER_DAY, type Plan, type PlanLimits } from "@/lib/game/plans";
import { currentAccount, type Account } from "./auth";
import { sql } from "./db";
import { fail } from "./http";
import { accountsRequired } from "./sign-in";

export interface Quota {
  plan: Plan;
  /** Dives opened today, the Daily Dive aside. */
  used: number;
  /** Null on Pro: no limit to show. */
  limit: number | null;
}

/** Dives an account opened since midnight in Paris, the day the Daily Dive also turns. */
export async function divesToday(userId: string, now = Date.now()): Promise<{ total: number; ai: number }> {
  const rows = await sql<{ total: number; ai: number }>(
    `select count(*)::int as total,
            count(*) filter (where generator in ('ai', 'mixed'))::int as ai
       from rooms
      where user_id = $1 and daily_day is null and created_at >= to_timestamp($2::float8 / 1000)`,
    [userId, dailyStartAt(now)],
  );
  return { total: Number(rows[0]?.total ?? 0), ai: Number(rows[0]?.ai ?? 0) };
}

export async function quotaFor(account: Account): Promise<Quota> {
  const { total } = await divesToday(account.id);
  return { plan: account.plan, used: total, limit: account.plan === "pro" ? null : FREE_DIVES_PER_DAY };
}

/** Whether the account may open one more dive today, and whether that dive may call the model. */
export async function admit(account: Account): Promise<{ allowed: boolean; ai: boolean }> {
  const today = await divesToday(account.id);
  if (account.plan === "pro") return { allowed: true, ai: today.ai < PRO_AI_DIVES_PER_DAY };
  return { allowed: today.total < FREE_DIVES_PER_DAY, ai: true };
}

export type Admission =
  | { ok: true; account: Account | null; limits: PlanLimits; ai: boolean }
  | { ok: false; response: NextResponse };

/**
 * The checks before opening a dive: signed in, and under the plan's daily
 * count. On a deployment with no way to sign in, everyone gets the Free limits
 * on size but no daily count.
 */
export async function admitDive(): Promise<Admission> {
  if (!accountsRequired()) return { ok: true, account: null, limits: PLAN_LIMITS.free, ai: true };
  const account = await currentAccount();
  if (!account) return { ok: false, response: fail("need_account", 401) };
  const { allowed, ai } = await admit(account);
  if (!allowed) return { ok: false, response: fail("quota_reached", 403) };
  return { ok: true, account, limits: PLAN_LIMITS[account.plan], ai };
}
