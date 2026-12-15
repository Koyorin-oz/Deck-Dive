import "server-only";
import { NextResponse } from "next/server";
import { FriendError } from "./friends";
import { GameError } from "./store";

export type ApiErrorCode =
  | GameError["code"]
  | FriendError["code"]
  | "bad_request"
  | "cross_site"
  | "rate_limited"
  | "too_large"
  | "not_enough_text"
  | "no_database"
  | "need_account"
  | "quota_reached"
  | "pro_only"
  | "email_failed"
  | "link_expired"
  | "billing_unavailable"
  | "server_error";

export function fail(code: ApiErrorCode, status: number, details?: Record<string, number>): NextResponse {
  return NextResponse.json({ ...details, error: code }, { status, headers: { "cache-control": "no-store" } });
}

export function ok<T>(body: T): NextResponse {
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}

/**
 * Refuses a write another site's page triggered. Requests without the header
 * (older browsers, scripts) pass: the session cookie is SameSite=Lax, so a
 * cross-site POST from those browsers carries no account either.
 */
export function crossSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}

export function playerToken(request: Request): string | null {
  const token = request.headers.get("x-player-token");
  return token && /^[a-f0-9]{48}$/.test(token) ? token : null;
}

export async function readJson(request: Request, maxBytes: number): Promise<unknown | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Runs a route body, mapping game errors to their status and hiding the rest. */
export async function handle(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof GameError || error instanceof FriendError) return fail(error.code, error.status);
    console.error("[api] unexpected error:", error instanceof Error ? error.message : "unknown");
    return fail("server_error", 500);
  }
}
