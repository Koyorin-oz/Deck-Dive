import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  admitUploads,
  formatPrice,
  FREE_UPLOADS_PER_DAY,
  PLAN_LIMITS,
  PRO_AI_DIVES_PER_DAY,
  PRO_PRICE_CENTS,
  uploadsLeft,
} from "@/lib/game/plans";

const { sql, currentAccount, accountsRequired } = vi.hoisted(() => ({
  sql: vi.fn(),
  currentAccount: vi.fn(),
  accountsRequired: vi.fn(() => true),
}));
vi.mock("@/lib/server/db", () => ({ sql, hasSharedStorage: () => true }));
vi.mock("@/lib/server/auth", () => ({ currentAccount }));
vi.mock("@/lib/server/sign-in", () => ({ accountsRequired }));

const { admitDive, quotaFor, usageToday } = await import("@/lib/server/plans");

describe("plan numbers", () => {
  it("gives Free 7 uploads a day and Pro a fair-use cap of 6 AI dives", () => {
    expect(FREE_UPLOADS_PER_DAY).toBe(7);
    expect(PRO_AI_DIVES_PER_DAY).toBe(6);
  });

  it("prices Pro at $3.99 a month", () => {
    expect(PRO_PRICE_CENTS).toBe(399);
    expect(formatPrice(PRO_PRICE_CENTS, "en")).toBe("$3.99");
    expect(formatPrice(PRO_PRICE_CENTS, "fr")).toMatch(/^3,99\s\$US$/);
  });

  it("keeps Pro at 10 decks and 30 questions a dive", () => {
    expect(PLAN_LIMITS.pro.decks).toBe(10);
    expect(Math.max(...PLAN_LIMITS.pro.questionCounts)).toBe(30);
  });
});

describe("uploadsLeft", () => {
  it("counts down from 7 on Free and never below 0", () => {
    expect(uploadsLeft("free", 0)).toBe(7);
    expect(uploadsLeft("free", 3)).toBe(4);
    expect(uploadsLeft("free", 7)).toBe(0);
    expect(uploadsLeft("free", 9)).toBe(0);
  });

  it("has nothing to count on Pro", () => {
    expect(uploadsLeft("pro", 0)).toBeNull();
    expect(uploadsLeft("pro", 40)).toBeNull();
  });
});

describe("admitUploads", () => {
  it("counts deck files, not dives", () => {
    expect(admitUploads("free", { uploads: 4, aiDives: 0 }, 3)).toEqual({ allowed: true, ai: true });
    expect(admitUploads("free", { uploads: 5, aiDives: 0 }, 3)).toEqual({ allowed: false, left: 2 });
  });

  it("refuses once the 7 are used, and says none are left", () => {
    expect(admitUploads("free", { uploads: 6, aiDives: 0 }, 1)).toEqual({ allowed: true, ai: true });
    expect(admitUploads("free", { uploads: 7, aiDives: 0 }, 1)).toEqual({ allowed: false, left: 0 });
  });

  it("lets a dive with no upload through on a spent day", () => {
    expect(admitUploads("free", { uploads: 7, aiDives: 0 }, 0)).toEqual({ allowed: true, ai: true });
  });

  it("never refuses Pro, and switches its AI off past the fair-use cap", () => {
    expect(admitUploads("pro", { uploads: 80, aiDives: 5 }, 10)).toEqual({ allowed: true, ai: true });
    expect(admitUploads("pro", { uploads: 80, aiDives: 6 }, 10)).toEqual({ allowed: true, ai: false });
  });
});

describe("admitDive", () => {
  const free = { id: "u1", email: "a@b.c", name: "", plan: "free", proUntil: null, billing: false };
  const pro = { ...free, plan: "pro" };

  beforeEach(() => {
    sql.mockReset();
    currentAccount.mockReset();
    accountsRequired.mockReturnValue(true);
  });

  it("asks a signed-out visitor to sign in, for decks and starters alike", async () => {
    currentAccount.mockResolvedValue(null);
    for (const decks of [0, 2]) {
      const admission = await admitDive(decks);
      expect(admission.ok).toBe(false);
      if (!admission.ok) {
        expect(admission.response.status).toBe(401);
        expect(await admission.response.json()).toEqual({ error: "need_account" });
      }
    }
  });

  it("refuses with quota_reached and the uploads left", async () => {
    currentAccount.mockResolvedValue(free);
    sql.mockResolvedValue([{ uploads: 5, ai: 2 }]);
    const admission = await admitDive(3);
    expect(admission.ok).toBe(false);
    if (!admission.ok) {
      expect(admission.response.status).toBe(403);
      expect(await admission.response.json()).toEqual({ error: "quota_reached", left: 2, limit: 7 });
    }
  });

  it("admits a starter dive or a rematch without reading the day's count", async () => {
    currentAccount.mockResolvedValue(free);
    const admission = await admitDive(0);
    expect(admission).toMatchObject({ ok: true, account: free, limits: PLAN_LIMITS.free });
    expect(sql).not.toHaveBeenCalled();
  });

  it("admits Pro with its own limits, offline past the AI cap", async () => {
    currentAccount.mockResolvedValue(pro);
    sql.mockResolvedValue([{ uploads: 30, ai: 6 }]);
    expect(await admitDive(10)).toMatchObject({ ok: true, limits: PLAN_LIMITS.pro, ai: false });
  });

  it("keeps the open behaviour where no one can sign in", async () => {
    accountsRequired.mockReturnValue(false);
    expect(await admitDive(5)).toMatchObject({ ok: true, account: null, ai: true });
    expect(currentAccount).not.toHaveBeenCalled();
  });
});

describe("usageToday and quotaFor", () => {
  beforeEach(() => sql.mockReset());

  it("sums uploaded decks since midnight in Paris, Daily Dives aside", async () => {
    sql.mockResolvedValue([{ uploads: 4, ai: 1 }]);
    expect(await usageToday("u1", Date.UTC(2026, 11, 14, 20, 0))).toEqual({ uploads: 4, aiDives: 1 });
    const [query, params] = sql.mock.calls[0];
    expect(query).toMatch(/sum\(deck_count\)/);
    expect(query).toMatch(/deck_count > 0 and generator in \('ai', 'mixed'\)/);
    expect(query).toMatch(/daily_day is null/);
    expect(params).toEqual(["u1", Date.UTC(2026, 11, 13, 23, 0)]);
  });

  it("tells the page how many uploads are left", async () => {
    sql.mockResolvedValue([{ uploads: 3, ai: 0 }]);
    const account = { id: "u1", email: "a@b.c", name: "", plan: "free" as const, proUntil: null, billing: false };
    expect(await quotaFor(account)).toEqual({ plan: "free", used: 3, limit: 7, left: 4 });
    expect(await quotaFor({ ...account, plan: "pro" })).toEqual({ plan: "pro", used: 3, limit: null, left: null });
  });
});
