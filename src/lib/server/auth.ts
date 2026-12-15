import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { newFriendCode } from "@/lib/game/friends";
import type { Plan } from "@/lib/game/plans";
import { sql } from "./db";
import { microsoftLink, type MicrosoftIdentity } from "./microsoft";

export const SESSION_COOKIE = "deckdive_session";
const SESSION_DAYS = 30;
/** How long a sign-in link stays valid. */
export const LOGIN_LINK_MINUTES = 15;

export interface Account {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  /** When Pro ends unless renewed, in ms. */
  proUntil: number | null;
  /** Has a Stripe customer, so the billing portal can open. */
  billing: boolean;
}

/** A random secret for a cookie or a link: 256 bits, URL-safe. */
export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function isSecret(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** A path on this site to land on after signing in; anything else goes home. */
export function safeNext(next: string | null | undefined): string {
  return typeof next === "string" && /^\/(?![/\\])[^\s]*$/.test(next) && next.length <= 200 ? next : "/";
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "23505";
}

/** Opens an account with its own friend code; `onConflict` says what happens when the address has one. */
async function insertUser(email: string, name: string, onConflict: string): Promise<string | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      const rows = await sql<{ id: string }>(
        `insert into users (id, email, name, friend_code) values ($1, $2, $3, $4)
         on conflict (email) ${onConflict}
         returning id`,
        [randomBytes(12).toString("hex"), normalizeEmail(email), name.slice(0, 60), newFriendCode(randomInt)],
      );
      return rows[0]?.id ?? null;
    } catch (error) {
      // Two accounts drew the same friend code: draw again.
      if (attempt < 4 && isUniqueViolation(error)) continue;
      throw error;
    }
  }
}

/** Finds the account of an address, opening it on first sign-in with its own friend code. */
export async function accountForEmail(email: string, name = ""): Promise<string> {
  const id = await insertUser(
    email,
    name,
    `do update set name = case when users.name = '' then excluded.name else users.name end`,
  );
  if (id === null) throw new Error("account upsert returned no row");
  return id;
}

/** Opens an account for an address no account has; null when one already does. */
export async function createAccount(email: string, name = ""): Promise<string | null> {
  return insertUser(email, name, "do nothing");
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Signs this browser in. Call from a Route Handler: it sets a cookie. */
export async function startSession(userId: string): Promise<void> {
  const token = newSecret();
  await sql(`delete from sessions where expires_at < now()`);
  await sql(
    `insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + ($3::int * interval '1 day'))`,
    [hashSecret(token), userId, SESSION_DAYS],
  );
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(SESSION_DAYS * 86_400));
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (isSecret(token)) await sql(`delete from sessions where token_hash = $1`, [hashSecret(token)]);
  store.delete(SESSION_COOKIE);
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  plan: string;
  pro_until_ms: number | null;
  stripe_customer: string | null;
}

export function toAccount(row: UserRow, now = Date.now()): Account {
  const proUntil = row.pro_until_ms === null ? null : Number(row.pro_until_ms);
  const pro = row.plan === "pro" && (proUntil === null || proUntil > now);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    plan: pro ? "pro" : "free",
    proUntil,
    billing: row.stripe_customer !== null,
  };
}

const USER_COLUMNS = `u.id, u.email, u.name, u.plan, u.stripe_customer,
  (extract(epoch from u.pro_until) * 1000)::float8 as pro_until_ms`;

/** The signed-in account of this request, or null. */
export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!isSecret(token)) return null;
  const rows = await sql<UserRow>(
    `select ${USER_COLUMNS} from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashSecret(token)],
  );
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function accountById(id: string): Promise<Account | null> {
  const rows = await sql<UserRow>(`select ${USER_COLUMNS} from users u where u.id = $1`, [id]);
  return rows[0] ? toAccount(rows[0]) : null;
}

/** Keeps a sign-in link's secret; the link carries the secret, the table only its hash. */
export async function createLoginToken(email: string): Promise<string> {
  const token = newSecret();
  await sql(`delete from login_tokens where expires_at < now()`);
  await sql(
    `insert into login_tokens (token_hash, email, expires_at) values ($1, $2, now() + ($3::int * interval '1 minute'))`,
    [hashSecret(token), normalizeEmail(email), LOGIN_LINK_MINUTES],
  );
  return token;
}

/** Spends a sign-in link: valid once, before it expires. Returns the address it was sent to. */
export async function spendLoginToken(token: string): Promise<string | null> {
  const rows = await sql<{ email: string }>(
    `delete from login_tokens where token_hash = $1 and expires_at > now() returning email`,
    [hashSecret(token)],
  );
  return rows[0]?.email ?? null;
}

/** Signs in with Google: the Google account first, then a verified address that already has an account. */
export async function accountForGoogle(subject: string, email: string, name: string): Promise<string> {
  const linked = await sql<{ user_id: string }>(
    `select user_id from oauth_accounts where provider = 'google' and subject = $1`,
    [subject],
  );
  if (linked[0]) return linked[0].user_id;
  const id = await accountForEmail(email, name);
  await sql(
    `insert into oauth_accounts (provider, subject, user_id) values ('google', $1, $2) on conflict do nothing`,
    [subject, id],
  );
  return id;
}

export type MicrosoftSignIn = { ok: true; userId: string } | { ok: false; reason: "email_taken" | "email_unverified" };

/**
 * Signs in with Microsoft: the Microsoft account first, then, only when
 * Microsoft verified the address, the account on it or a new one. See
 * `microsoftLink`.
 */
export async function accountForMicrosoft(identity: MicrosoftIdentity): Promise<MicrosoftSignIn> {
  const linked = await sql<{ user_id: string }>(
    `select user_id from oauth_accounts where provider = 'microsoft' and subject = $1`,
    [identity.subject],
  );
  const owner = linked[0]
    ? []
    : await sql<{ id: string }>(`select id from users where email = $1`, [normalizeEmail(identity.email)]);
  const decision = microsoftLink({
    linkedUserId: linked[0]?.user_id ?? null,
    emailOwnerId: owner[0]?.id ?? null,
    emailVerified: identity.emailVerified,
  });
  if (decision.kind === "linked") return { ok: true, userId: decision.userId };
  if (decision.kind === "refuse") return { ok: false, reason: decision.reason };
  const userId = decision.kind === "link" ? decision.userId : await createAccount(identity.email, identity.name);
  // The address found an account between the lookup and the insert.
  if (userId === null) return { ok: false, reason: "email_taken" };
  await sql(
    `insert into oauth_accounts (provider, subject, user_id) values ('microsoft', $1, $2) on conflict do nothing`,
    [identity.subject, userId],
  );
  return { ok: true, userId };
}

/** Short-lived cookies holding a Google or Microsoft sign-in's state between the redirect and the callback. */
export const OAUTH_COOKIES = { state: "deckdive_oauth_state", verifier: "deckdive_oauth_verifier", next: "deckdive_oauth_next" };

export async function setOauthCookies(values: { state: string; verifier: string; next: string }): Promise<void> {
  const store = await cookies();
  const options = cookieOptions(600);
  store.set(OAUTH_COOKIES.state, values.state, options);
  store.set(OAUTH_COOKIES.verifier, values.verifier, options);
  store.set(OAUTH_COOKIES.next, values.next, options);
}

export async function takeOauthCookies(): Promise<{ state?: string; verifier?: string; next?: string }> {
  const store = await cookies();
  const values = {
    state: store.get(OAUTH_COOKIES.state)?.value,
    verifier: store.get(OAUTH_COOKIES.verifier)?.value,
    next: store.get(OAUTH_COOKIES.next)?.value,
  };
  for (const name of Object.values(OAUTH_COOKIES)) store.delete(name);
  return values;
}
