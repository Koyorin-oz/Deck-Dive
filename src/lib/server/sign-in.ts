import "server-only";
import { Google, MicrosoftEntraId } from "arctic";
import { emailConfigured } from "./email";

export interface SignInMethods {
  email: boolean;
  google: boolean;
  microsoft: boolean;
}

/** Google sign-in, when the app has an OAuth client. Its redirect URI must be registered in Google Cloud. */
export function googleClient(origin: string): Google | null {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return id && secret ? new Google(id, secret, `${origin}/api/auth/google/callback`) : null;
}

/**
 * Microsoft sign-in, work, school and personal accounts alike (the "common"
 * tenant), when the app is registered in Entra ID with this redirect URI.
 */
export function microsoftClient(origin: string): MicrosoftEntraId | null {
  const id = process.env.MICROSOFT_CLIENT_ID?.trim();
  const secret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
  return id && secret ? new MicrosoftEntraId("common", id, secret, `${origin}/api/auth/microsoft/callback`) : null;
}

/**
 * The ways to sign in on this deployment. Email always works on a local copy,
 * where the link lands in the server log; in production it needs Resend.
 */
export function signInMethods(): SignInMethods {
  return {
    email: emailConfigured() || process.env.NODE_ENV !== "production",
    google: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
    microsoft: Boolean(process.env.MICROSOFT_CLIENT_ID?.trim() && process.env.MICROSOFT_CLIENT_SECRET?.trim()),
  };
}

/**
 * Whether opening a dive takes an account. A deployment with no way to sign
 * in keeps the old behaviour (anyone may open a dive) rather than lock
 * everyone out.
 */
export function accountsRequired(): boolean {
  const methods = signInMethods();
  return methods.email || methods.google || methods.microsoft;
}
