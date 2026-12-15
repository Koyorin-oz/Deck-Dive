import { isAdmin, noteVisit } from "@/lib/server/admin";
import { currentAccount } from "@/lib/server/auth";
import { billingConfigured } from "@/lib/server/billing";
import { hasSharedStorage } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { quotaFor } from "@/lib/server/plans";
import { accountsRequired, signInMethods } from "@/lib/server/sign-in";

/** Who is signed in on this browser, today's dives, and how one may sign in here. */
export async function GET(request: Request) {
  return handle(async () => {
    const account = hasSharedStorage() ? await currentAccount() : null;
    if (account) await noteVisit(account.id, request);
    return ok({
      account,
      quota: account ? await quotaFor(account) : null,
      methods: signInMethods(),
      required: accountsRequired(),
      billing: billingConfigured(),
      admin: isAdmin(account),
    });
  });
}
