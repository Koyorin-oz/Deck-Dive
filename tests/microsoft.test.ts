import { beforeEach, describe, expect, it, vi } from "vitest";

const { sql } = vi.hoisted(() => ({ sql: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ sql, hasSharedStorage: () => true }));

const { CONSUMER_TENANT, microsoftIdentity, microsoftLink } = await import("@/lib/server/microsoft");
const { accountForMicrosoft } = await import("@/lib/server/auth");
const { canonicalHop } = await import("@/lib/server/site");

describe("microsoftLink", () => {
  it("signs a known Microsoft account into its own account, whatever the address says", () => {
    for (const emailVerified of [true, false]) {
      expect(microsoftLink({ linkedUserId: "u1", emailOwnerId: "u2", emailVerified })).toEqual({ kind: "linked", userId: "u1" });
    }
  });

  it("joins an existing account only when Microsoft verified the address", () => {
    expect(microsoftLink({ linkedUserId: null, emailOwnerId: "u2", emailVerified: true })).toEqual({ kind: "link", userId: "u2" });
  });

  it("refuses an unverified address that already has an account", () => {
    expect(microsoftLink({ linkedUserId: null, emailOwnerId: "u2", emailVerified: false })).toEqual({
      kind: "refuse",
      reason: "email_taken",
    });
  });

  it("opens a new account only for a verified address no one has", () => {
    expect(microsoftLink({ linkedUserId: null, emailOwnerId: null, emailVerified: true })).toEqual({ kind: "create" });
  });

  it("never opens an account on an unverified address, so its owner cannot inherit it later", () => {
    expect(microsoftLink({ linkedUserId: null, emailOwnerId: null, emailVerified: false })).toEqual({
      kind: "refuse",
      reason: "email_unverified",
    });
  });
});

describe("microsoftIdentity", () => {
  it("prefers the object id to sub, and reads xms_edov", () => {
    expect(
      microsoftIdentity({ oid: "oid-1", sub: "sub-1", email: "lina@contoso.com", name: "Lina", xms_edov: true }),
    ).toEqual({ subject: "oid-1", email: "lina@contoso.com", name: "Lina", emailVerified: true });
  });

  it("falls back to sub when there is no object id", () => {
    expect(microsoftIdentity({ sub: "sub-1", email: "lina@contoso.com" })?.subject).toBe("sub-1");
  });

  it("only counts xms_edov when it is exactly true", () => {
    for (const xms_edov of [undefined, false, "true", 1]) {
      expect(microsoftIdentity({ oid: "o", email: "lina@contoso.com", xms_edov })?.emailVerified).toBe(false);
    }
  });

  it("trusts the address of a personal Microsoft account", () => {
    expect(microsoftIdentity({ oid: "o", tid: CONSUMER_TENANT, email: "lina@outlook.com" })?.emailVerified).toBe(true);
    expect(microsoftIdentity({ oid: "o", tid: CONSUMER_TENANT, preferred_username: "lina@outlook.com" })?.emailVerified).toBe(
      true,
    );
    expect(microsoftIdentity({ oid: "o", tid: "another-tenant", email: "lina@contoso.com" })?.emailVerified).toBe(false);
  });

  it("on a work account, takes preferred_username only when it looks like an address, and never as verified", () => {
    expect(microsoftIdentity({ oid: "o", preferred_username: "lina@outlook.com", xms_edov: true })).toEqual({
      subject: "o",
      email: "lina@outlook.com",
      name: "",
      emailVerified: false,
    });
    expect(microsoftIdentity({ oid: "o", preferred_username: "+33 6 12 34 56 78" })).toBeNull();
    expect(microsoftIdentity({ oid: "o", email: "not an address", preferred_username: "lina@outlook.com" })?.email).toBe(
      "lina@outlook.com",
    );
  });

  it("gives up without an id or an address", () => {
    expect(microsoftIdentity({ email: "lina@contoso.com" })).toBeNull();
    expect(microsoftIdentity({ oid: "  ", email: "lina@contoso.com" })).toBeNull();
    expect(microsoftIdentity({ oid: "o" })).toBeNull();
  });
});

describe("accountForMicrosoft", () => {
  const identity = { subject: "oid-1", email: "Lina@Contoso.com", name: "Lina", emailVerified: false };
  type Rows = Record<string, unknown>[];

  /** Answers each query by what it looks for, and records what was written. */
  function database(answers: { linked?: Rows; owner?: Rows; created?: Rows }) {
    sql.mockImplementation(async (query: string) => {
      if (query.includes("from oauth_accounts")) return answers.linked ?? [];
      if (query.includes("from users where email")) return answers.owner ?? [];
      if (query.includes("insert into users")) return answers.created ?? [];
      return [];
    });
  }
  const linkInserts = () => sql.mock.calls.filter(([query]) => String(query).includes("insert into oauth_accounts"));

  beforeEach(() => {
    sql.mockReset();
  });

  it("returns the linked account and writes nothing", async () => {
    database({ linked: [{ user_id: "u1" }] });
    expect(await accountForMicrosoft(identity)).toEqual({ ok: true, userId: "u1" });
    expect(sql).toHaveBeenCalledTimes(1);
  });

  it("links a verified address to its existing account", async () => {
    database({ owner: [{ id: "u2" }] });
    expect(await accountForMicrosoft({ ...identity, emailVerified: true })).toEqual({ ok: true, userId: "u2" });
    expect(linkInserts()[0][1]).toEqual(["oid-1", "u2"]);
  });

  it("looks the address up in lower case", async () => {
    database({ owner: [{ id: "u2" }] });
    await accountForMicrosoft(identity);
    const lookup = sql.mock.calls.find(([query]) => String(query).includes("from users where email"));
    expect(lookup?.[1]).toEqual(["lina@contoso.com"]);
  });

  it("refuses an unverified address that has an account, and links nothing", async () => {
    database({ owner: [{ id: "u2" }] });
    expect(await accountForMicrosoft(identity)).toEqual({ ok: false, reason: "email_taken" });
    expect(linkInserts()).toHaveLength(0);
  });

  it("refuses an unverified free address, and creates nothing", async () => {
    database({ created: [{ id: "u3" }] });
    expect(await accountForMicrosoft(identity)).toEqual({ ok: false, reason: "email_unverified" });
    expect(sql.mock.calls.some(([query]) => String(query).includes("insert into"))).toBe(false);
  });

  it("opens an account for a free verified address, never touching an existing one", async () => {
    database({ created: [{ id: "u3" }] });
    expect(await accountForMicrosoft({ ...identity, emailVerified: true })).toEqual({ ok: true, userId: "u3" });
    const insert = sql.mock.calls.find(([query]) => String(query).includes("insert into users"));
    expect(insert?.[0]).toMatch(/on conflict \(email\) do nothing/);
    expect(linkInserts()[0][1]).toEqual(["oid-1", "u3"]);
  });

  it("refuses when the address found an account between the lookup and the insert", async () => {
    database({ created: [] });
    expect(await accountForMicrosoft({ ...identity, emailVerified: true })).toEqual({ ok: false, reason: "email_taken" });
    expect(linkInserts()).toHaveLength(0);
  });
});

describe("canonicalHop", () => {
  const request = (url: string, host?: string) =>
    new Request(url, { headers: host ? { "x-forwarded-host": host, "x-forwarded-proto": "https" } : {} });
  const origin = "https://www.deck-dive.com";

  it("stays put on the canonical address", () => {
    expect(canonicalHop(request("https://www.deck-dive.com/api/auth/microsoft"), origin, "/api/auth/microsoft", "/new")).toBeNull();
  });

  it("sends another address to the canonical one once, marked hop=1", () => {
    expect(
      canonicalHop(request("https://deck-dive.vercel.app/api/auth/microsoft?next=/new"), origin, "/api/auth/microsoft", "/new"),
    ).toBe("https://www.deck-dive.com/api/auth/microsoft?next=%2Fnew&hop=1");
  });

  it("never redirects a second time, even if the address still differs", () => {
    const bare = "https://deck-dive.com";
    const back = request("https://www.deck-dive.com/api/auth/google?next=%2F&hop=1", "www.deck-dive.com");
    expect(canonicalHop(back, bare, "/api/auth/google", "/")).toBeNull();
  });
});
