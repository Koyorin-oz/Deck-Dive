import { decodeIdToken } from "arctic";
import { NextResponse } from "next/server";
import { accountForMicrosoft, safeNext, startSession, takeOauthCookies } from "@/lib/server/auth";
import { microsoftIdentity, type MicrosoftClaims } from "@/lib/server/microsoft";
import { microsoftClient } from "@/lib/server/sign-in";
import { siteOrigin } from "@/lib/server/site";

/** Where Microsoft sends the browser back: checks the state, then signs in. */
export async function GET(request: Request) {
  const origin = siteOrigin(request);
  const params = new URL(request.url).searchParams;
  const saved = await takeOauthCookies();
  const failed = (reason: "microsoft" | "microsoft_email" | "microsoft_unverified" = "microsoft") =>
    NextResponse.redirect(`${origin}/login?error=${reason}`);

  const code = params.get("code");
  const microsoft = microsoftClient(origin);
  if (!microsoft || !code || !saved.state || !saved.verifier || params.get("state") !== saved.state) return failed();
  try {
    const tokens = await microsoft.validateAuthorizationCode(code, saved.verifier);
    const identity = microsoftIdentity(decodeIdToken(tokens.idToken()) as MicrosoftClaims);
    if (!identity) return failed();
    const signedIn = await accountForMicrosoft(identity);
    if (!signedIn.ok) return failed(signedIn.reason === "email_taken" ? "microsoft_email" : "microsoft_unverified");
    await startSession(signedIn.userId);
  } catch (error) {
    console.error("[auth] Microsoft sign-in failed:", error instanceof Error ? error.message : "unknown");
    return failed();
  }
  return NextResponse.redirect(`${origin}${safeNext(saved.next)}`);
}
