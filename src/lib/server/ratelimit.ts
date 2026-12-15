import "server-only";
import { createHash } from "node:crypto";
import { sql } from "./db";

export interface Limit {
  bucket: string;
  max: number;
  windowSeconds: number;
}

/**
 * Counts an event against each limit and reports whether all of them still
 * have room. Kept in the database: on serverless hosting no instance sees
 * every request, so an in-memory counter would not limit anything.
 */
export async function allow(limits: Limit[]): Promise<boolean> {
  for (const limit of limits) {
    const rows = await sql<{ n: number }>(
      `select count(*)::int as n from rate_events
        where bucket = $1 and at > now() - ($2::float8 * interval '1 second')`,
      [limit.bucket, limit.windowSeconds],
    );
    if ((rows[0]?.n ?? 0) >= limit.max) return false;
  }
  for (const limit of limits) {
    await sql(`insert into rate_events (bucket) values ($1)`, [limit.bucket]);
  }
  // Events older than the longest window are of no use to any limit.
  await sql(`delete from rate_events where at < now() - interval '2 days'`);
  return true;
}

/** The caller's address, hashed: limits need a stable key, not the address itself. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwarded || request.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`deckdive:${address}`).digest("hex").slice(0, 20);
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

const HOUR = 3600;
const DAY = 86_400;

export const limits = {
  createRoom: (key: string): Limit[] => [
    { bucket: `create:${key}`, max: 30, windowSeconds: HOUR },
    { bucket: "create:all", max: envInt("ROOMS_DAILY_LIMIT", 3000), windowSeconds: DAY },
  ],
  /** Model calls cost money: a per-caller cap and a hard daily ceiling for the whole app. */
  aiGeneration: (key: string): Limit[] => [
    { bucket: `ai:${key}`, max: 12, windowSeconds: HOUR },
    { bucket: "ai:all", max: envInt("AI_DAILY_LIMIT", 200), windowSeconds: DAY },
  ],
  join: (key: string): Limit[] => [{ bucket: `join:${key}`, max: 600, windowSeconds: HOUR }],
  /** Sign-in emails: per caller, per address (no inbox gets flooded), and under the mail provider's quota. */
  loginEmail: (key: string, address: string): Limit[] => [
    { bucket: `mail:${key}`, max: 10, windowSeconds: HOUR },
    { bucket: `mail-to:${createHash("sha256").update(address).digest("hex").slice(0, 20)}`, max: 5, windowSeconds: HOUR },
    { bucket: "mail:all", max: envInt("EMAILS_DAILY_LIMIT", 100), windowSeconds: DAY },
  ],
  signIn: (key: string): Limit[] => [{ bucket: `signin:${key}`, max: 60, windowSeconds: HOUR }],
  /** Per account and per caller, so friend codes cannot be tried one after another. */
  friendRequest: (userId: string, key: string): Limit[] => [
    { bucket: `friend-req:${userId}`, max: 30, windowSeconds: HOUR },
    { bucket: `friend-req-day:${userId}`, max: 100, windowSeconds: DAY },
    { bucket: `friend-req-ip:${key}`, max: 60, windowSeconds: HOUR },
  ],
  /** Answering, removing, blocking, renaming. */
  friendWrite: (userId: string): Limit[] => [{ bucket: `friend-write:${userId}`, max: 120, windowSeconds: HOUR }],
  directMessage: (userId: string): Limit[] => [
    { bucket: `dm:${userId}`, max: 20, windowSeconds: 60 },
    { bucket: `dm-day:${userId}`, max: 1000, windowSeconds: DAY },
  ],
  roomInvite: (userId: string): Limit[] => [{ bucket: `invite:${userId}`, max: 40, windowSeconds: HOUR }],
  /** "Why was I wrong?" requests. Generous: a whole class often shares one address, and most answers come from the cache. */
  explain: (key: string): Limit[] => [{ bucket: `explain:${key}`, max: 600, windowSeconds: HOUR }],
  /** Model calls for explanations: free for players, so a cap of their own, apart from the dives' AI budget. */
  explainAi: (key: string): Limit[] => [
    { bucket: `explain-ai:${key}`, max: 120, windowSeconds: HOUR },
    { bucket: "explain-ai:all", max: envInt("EXPLAIN_DAILY_LIMIT", 2000), windowSeconds: DAY },
  ],
};
