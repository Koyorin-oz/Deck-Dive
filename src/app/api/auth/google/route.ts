import { generateCodeVerifier, generateState } from "arctic";
import { NextResponse } from "next/server";
import { safeNext, setOauthCookies } from "@/lib/server/auth";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { googleClient } from "@/lib/server/sign-in";
import { canonicalHop, siteOrigin } from "@/lib/server/site";

/** Sends the browser to Google's account picker. */
export async function GET(request: Request) {
  const origin = siteOrigin(request);
  const next = safeNext(new URL(request.url).searchParams.get("next"));
  // The callback is registered for one address: start there, so the state cookies are on the same site.
  const hop = canonicalHop(request, origin, "/api/auth/google", next);
  if (hop) return NextResponse.redirect(hop);
  const google = googleClient(origin);
  if (!google || !(await allow(limits.signIn(clientKey(request))))) {
    return NextResponse.redirect(`${origin}/login?error=google`);
  }

  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, verifier, ["openid", "profile", "email"]);
  url.searchParams.set("prompt", "select_account");
  await setOauthCookies({ state, verifier, next });
  return NextResponse.redirect(url);
}
