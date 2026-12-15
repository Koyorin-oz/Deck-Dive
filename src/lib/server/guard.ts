import "server-only";
import type { NextResponse } from "next/server";
import { currentAccount, type Account } from "./auth";
import { hasSharedStorage } from "./db";
import { crossSite, fail } from "./http";

export type Guarded = { ok: true; account: Account } | { ok: false; response: NextResponse };

/** The checks before anything a signed-in account does: same site for writes, a database, an account. */
export async function signedIn(request: Request, { write }: { write: boolean }): Promise<Guarded> {
  if (write && crossSite(request)) return { ok: false, response: fail("cross_site", 403) };
  if (!hasSharedStorage()) return { ok: false, response: fail("no_database", 503) };
  const account = await currentAccount();
  if (!account) return { ok: false, response: fail("need_account", 401) };
  return { ok: true, account };
}
