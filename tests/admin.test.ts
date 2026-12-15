import { afterEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ sql: vi.fn<(text: string, params?: unknown[]) => Promise<unknown[]>>() }));
vi.mock("@/lib/server/db", () => ({ sql: db.sql, hasSharedStorage: () => true }));

const { adminOverview, isAdmin, noteVisit, visitFrom } = await import("@/lib/server/admin");

function request(headers: Record<string, string>): Request {
  return new Request("https://www.deck-dive.com/api/auth/me", { headers });
}

afterEach(() => {
  vi.unstubAllEnvs();
  db.sql.mockReset();
});

describe("isAdmin", () => {
  it("opens the dashboard only to the listed emails, whatever their case", () => {
    vi.stubEnv("ADMIN_EMAILS", " Owner@Example.com , second@example.com");
    expect(isAdmin({ email: "owner@example.com" })).toBe(true);
    expect(isAdmin({ email: "SECOND@example.com" })).toBe(true);
    expect(isAdmin({ email: "someone@example.com" })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("opens it to nobody when the list is unset or empty", () => {
    vi.stubEnv("ADMIN_EMAILS", "");
    expect(isAdmin({ email: "owner@example.com" })).toBe(false);
    vi.stubEnv("ADMIN_EMAILS", " , ");
    expect(isAdmin({ email: "" })).toBe(false);
  });
});

describe("visitFrom", () => {
  it("takes the first forwarded address and Vercel's place", () => {
    expect(
      visitFrom(
        request({ "x-forwarded-for": "94.200.1.2, 10.0.0.1", "x-vercel-ip-country": "AE", "x-vercel-ip-city": "Dubai%20Marina" }),
      ),
    ).toEqual({ ip: "94.200.1.2", country: "AE", city: "Dubai Marina" });
    expect(visitFrom(request({ "x-real-ip": "2001:db8::1" }))).toEqual({ ip: "2001:db8::1", country: null, city: null });
  });

  it("keeps nothing that is not an address", () => {
    expect(visitFrom(request({})).ip).toBeNull();
    expect(visitFrom(request({ "x-forwarded-for": "<script>" })).ip).toBeNull();
  });
});

describe("noteVisit", () => {
  it("writes the address, and skips a request without one", async () => {
    db.sql.mockResolvedValue([]);
    await noteVisit("u1", request({ "x-forwarded-for": "94.200.1.2", "x-vercel-ip-country": "AE" }));
    expect(db.sql).toHaveBeenCalledTimes(1);
    expect(db.sql.mock.calls[0][1]).toEqual(["u1", "94.200.1.2", "AE", null]);
    await noteVisit("u1", request({}));
    expect(db.sql).toHaveBeenCalledTimes(1);
  });

  it("never fails the request it rides on", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    db.sql.mockRejectedValue(new Error("db down"));
    await expect(noteVisit("u1", request({ "x-forwarded-for": "94.200.1.2" }))).resolves.toBeUndefined();
  });
});

describe("adminOverview", () => {
  it("shapes counts, accounts and live rooms", async () => {
    const now = Date.now();
    db.sql.mockImplementation(async (text: string) => {
      if (text.includes("as accounts")) return [{ accounts: 3, pro: 1, online: 1, new_today: 2, diving: 4, live_rooms: 1 }];
      if (text.includes("from users u")) {
        return [
          {
            id: "u1", email: "a@b.c", name: "Lina", pro: true, friend_code: "ABC123", created_ms: now - 86_400_000,
            seen_ms: now - 5_000, last_ip: "94.200.1.2", last_country: "AE", last_city: "Dubai",
            providers: ["google"], dives: 3,
          },
          {
            id: "u2", email: "d@e.f", name: "", pro: false, friend_code: null, created_ms: now - 1000,
            seen_ms: null, last_ip: null, last_country: null, last_city: null, providers: null, dives: 0,
          },
        ];
      }
      return [
        {
          code: "ABCDE", mode: "classic", phase: "question", daily_day: 12, decks: [], created_ms: now - 60_000,
          owner: null, players: ["Noor", "Sam"],
        },
      ];
    });
    const overview = await adminOverview();
    expect(overview.stats).toEqual({ accounts: 3, pro: 1, online: 1, newToday: 2, diving: 4, liveRooms: 1 });
    expect(overview.users[0]).toMatchObject({ plan: "pro", online: true, providers: ["google"], lastIp: "94.200.1.2", dives: 3 });
    expect(overview.users[1]).toMatchObject({ plan: "free", online: false, providers: [], lastSeenAt: null });
    expect(overview.rooms).toEqual([
      { code: "ABCDE", mode: "classic", phase: "question", daily: true, decks: [], createdAt: now - 60_000, owner: null, players: ["Noor", "Sam"] },
    ]);
  });
});
