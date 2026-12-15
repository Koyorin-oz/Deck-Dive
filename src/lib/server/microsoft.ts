import "server-only";

/** The claims read from a Microsoft ID token. Typed loosely: the token is decoded, not trusted for its shape. */
export interface MicrosoftClaims {
  oid?: unknown;
  sub?: unknown;
  email?: unknown;
  preferred_username?: unknown;
  name?: unknown;
  tid?: unknown;
  xms_edov?: unknown;
}

export interface MicrosoftIdentity {
  /** The person's object id, the same for every app of their directory; `sub` when the token has none. */
  subject: string;
  email: string;
  name: string;
  /** Microsoft vouches for the address: a personal account, or `xms_edov` on a work one. */
  emailVerified: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The tenant of every personal Microsoft account (Outlook, Hotmail, Live), whose addresses Microsoft has confirmed. */
export const CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function emailLike(value: unknown): string | null {
  const candidate = text(value);
  return candidate !== null && candidate.length <= 254 && EMAIL.test(candidate) ? candidate : null;
}

/**
 * Who signed in, or null when the token lacks an id or an address. The
 * address is the `email` claim, else `preferred_username` when it reads like
 * an address. A personal account's address is confirmed by Microsoft. On a
 * work account, `xms_edov` only speaks for the `email` claim, so an address
 * taken from `preferred_username` there is never counted as verified.
 */
export function microsoftIdentity(claims: MicrosoftClaims): MicrosoftIdentity | null {
  const subject = text(claims.oid) ?? text(claims.sub);
  const fromEmail = emailLike(claims.email);
  const email = fromEmail ?? emailLike(claims.preferred_username);
  if (subject === null || email === null) return null;
  return {
    subject,
    email,
    name: text(claims.name)?.slice(0, 60) ?? "",
    emailVerified: claims.tid === CONSUMER_TENANT || (fromEmail !== null && claims.xms_edov === true),
  };
}

export type MicrosoftLink =
  /** This Microsoft account signed in before. */
  | { kind: "linked"; userId: string }
  /** First Microsoft sign-in on a verified address that already has an account: join them. */
  | { kind: "link"; userId: string }
  /** First Microsoft sign-in on a verified address no account has: open one. */
  | { kind: "create" }
  /** Microsoft does not vouch for the address: whether or not an account has it, it may belong to someone else. */
  | { kind: "refuse"; reason: "email_taken" | "email_unverified" };

/**
 * What a Microsoft sign-in does. Anyone can put any address on a work
 * Microsoft account, so an unverified address neither joins an existing
 * DeckDive account nor opens one: an account opened on someone else's
 * address would be shared with them the day they sign in by email.
 */
export function microsoftLink(input: {
  linkedUserId: string | null;
  emailOwnerId: string | null;
  emailVerified: boolean;
}): MicrosoftLink {
  if (input.linkedUserId !== null) return { kind: "linked", userId: input.linkedUserId };
  if (!input.emailVerified) {
    return { kind: "refuse", reason: input.emailOwnerId === null ? "email_unverified" : "email_taken" };
  }
  return input.emailOwnerId === null ? { kind: "create" } : { kind: "link", userId: input.emailOwnerId };
}
