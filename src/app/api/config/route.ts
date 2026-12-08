import { connection } from "next/server";
import { aiConfig } from "@/lib/questions/ai";
import { hasSharedStorage } from "@/lib/server/db";
import { ok } from "@/lib/server/http";

export async function GET() {
  // Read the environment per request: the key can be added after the build.
  await connection();
  const config = aiConfig();
  return ok({ ai: config !== null, provider: config?.provider ?? null, database: hasSharedStorage() });
}
