import { decodeIdToken } from "arctic";
import { NextResponse } from "next/server";
import { accountForGoogle, safeNext, startSession, takeOauthCookies } from "@/lib/server/auth";
import { googleClient } from "@/lib/server/sign-in";
import { siteOrigin } from "@/lib/server/site";

interface GoogleClaims {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

/** Where Google sends the browser back: checks the state, then signs in. */
export async function GET(request: Request) {
  const origin = siteOrigin(request);
  const params = new URL(request.url).searchParams;
  const saved = await takeOauthCookies();
  const failed = () => NextResponse.redirect(`${origin}/login?error=google`);

  const code = params.get("code");
  const google = googleClient(origin);
  if (!google || !code || !saved.state || !saved.verifier || params.get("state") !== saved.state) return failed();
  try {
    const tokens = await google.validateAuthorizationCode(code, saved.verifier);
    const claims = decodeIdToken(tokens.idToken()) as GoogleClaims;
    // An address Google has not verified could belong to someone else's DeckDive account.
    if (!claims.sub || !claims.email || claims.email_verified !== true) return failed();
    await startSession(await accountForGoogle(claims.sub, claims.email, claims.name ?? ""));
  } catch (error) {
    console.error("[auth] Google sign-in failed:", error instanceof Error ? error.message : "unknown");
    return failed();
  }
  return NextResponse.redirect(`${origin}${safeNext(saved.next)}`);
}
