import { dailyNumber } from "@/lib/game/daily";
import { dailySet } from "@/lib/server/daily";
import { hasSharedStorage } from "@/lib/server/db";
import { fail, handle, ok } from "@/lib/server/http";

export const maxDuration = 60;

/** Called by Vercel Cron the evening before: writes tomorrow's dive so nobody waits for it. */
export async function GET(request: Request) {
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return fail("not_player", 401);
    if (!hasSharedStorage()) return fail("no_database", 503);
    const tomorrow = dailyNumber(Date.now() + 6 * 3_600_000);
    const prompts = await dailySet(tomorrow);
    return ok({ day: tomorrow, prompts: prompts.length });
  });
}
