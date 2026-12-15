import { generateCodeVerifier, generateState } from "arctic";
import { NextResponse } from "next/server";
import { safeNext, setOauthCookies } from "@/lib/server/auth";
import { allow, clientKey, limits } from "@/lib/server/ratelimit";
import { microsoftClient } from "@/lib/server/sign-in";
import { canonicalHop, siteOrigin } from "@/lib/server/site";

/** Sends the browser to Microsoft's account picker. */
export async function GET(request: Request) {
  const origin = siteOrigin(request);
  const next = safeNext(new URL(request.url).searchParams.get("next"));
  // The callback is registered for one address: start there, so the state cookies are on the same site.
  const hop = canonicalHop(request, origin, "/api/auth/microsoft", next);
  if (hop) return NextResponse.redirect(hop);
  const microsoft = microsoftClient(origin);
  if (!microsoft || !(await allow(limits.signIn(clientKey(request))))) {
    return NextResponse.redirect(`${origin}/login?error=microsoft`);
  }

  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = microsoft.createAuthorizationURL(state, verifier, ["openid", "profile", "email"]);
  url.searchParams.set("prompt", "select_account");
  await setOauthCookies({ state, verifier, next });
  return NextResponse.redirect(url);
}
