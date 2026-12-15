import "server-only";

function asOrigin(host: string): string {
  return new URL(host.startsWith("http") ? host : `https://${host}`).origin;
}

/** The address the visitor typed, as the proxy in front of the app saw it. */
export function requestOrigin(request: Request): string {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host");
  if (!host) return new URL(request.url).origin;
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || new URL(request.url).protocol.slice(0, -1);
  return `${proto}://${host}`;
}

/**
 * The site's own address, for links sent by email and the Google redirect.
 * Taken from the configuration when there is one, so a forged Host header
 * cannot make a sign-in email point somewhere else.
 */
export function siteOrigin(request: Request): string {
  const configured = process.env.SITE_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return configured ? asOrigin(configured) : requestOrigin(request);
}

/**
 * Where an OAuth start must send the browser first, so its state cookies sit
 * on the address the provider sends it back to; null to carry on here. At
 * most one hop: when that address redirects back here itself (deck-dive.com
 * answers with a 308 to www.deck-dive.com), the second visit carries `hop=1`
 * and goes ahead instead of looping.
 */
export function canonicalHop(request: Request, origin: string, path: string, next: string): string | null {
  if (requestOrigin(request) === origin || new URL(request.url).searchParams.get("hop") === "1") return null;
  return `${origin}${path}?next=${encodeURIComponent(next)}&hop=1`;
}
