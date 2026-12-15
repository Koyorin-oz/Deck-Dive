import "server-only";
import type { AdminOverview } from "@/lib/game/admin";
import { CONNECTED_WINDOW_S } from "@/lib/game/constants";
import { ONLINE_WINDOW_S } from "@/lib/game/friends";
import type { GameMode, Phase } from "@/lib/game/types";
import { normalizeEmail, type Account } from "./auth";
import { sql } from "./db";

const MAX_USERS = 1000;
const MAX_ROOMS = 50;

/** The site owner, from `ADMIN_EMAILS` (comma-separated). Nobody when it is unset. */
export function isAdmin(account: Pick<Account, "email"> | null): boolean {
  if (!account) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => normalizeEmail(email))
    .filter((email) => email !== "");
  return admins.includes(normalizeEmail(account.email));
}

function header(request: Request, name: string, max: number): string | null {
  const value = request.headers.get(name)?.trim() ?? "";
  if (value === "") return null;
  try {
    return decodeURIComponent(value).slice(0, max);
  } catch {
    return value.slice(0, max);
  }
}

/** The caller's address and, on Vercel, its approximate place. */
export function visitFrom(request: Request): { ip: string | null; country: string | null; city: string | null } {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const raw = forwarded || request.headers.get("x-real-ip")?.trim() || "";
  const ip = /^[0-9a-fA-F:.]{2,45}$/.test(raw) ? raw : null;
  return { ip, country: header(request, "x-vercel-ip-country", 8), city: header(request, "x-vercel-ip-city", 80) };
}

/** Remembers where a signed-in account last came from. Never fails the request it rides on. */
export async function noteVisit(userId: string, request: Request): Promise<void> {
  const { ip, country, city } = visitFrom(request);
  if (ip === null) return;
  try {
    // Written when the address changes, or every ten minutes at most.
    await sql(
      `update users set last_ip = $2, last_country = $3, last_city = $4, last_ip_at = now()
        where id = $1 and (last_ip is distinct from $2 or last_ip_at is null or last_ip_at < now() - interval '10 minutes')`,
      [userId, ip, country, city],
    );
  } catch (error) {
    console.warn(`[admin] visit not recorded: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  pro: boolean;
  friend_code: string | null;
  created_ms: number;
  seen_ms: number | null;
  last_ip: string | null;
  last_country: string | null;
  last_city: string | null;
  providers: string[] | null;
  dives: number;
}

interface RoomRow {
  code: string;
  mode: GameMode;
  phase: Phase;
  daily_day: number | null;
  decks: { name: string }[];
  created_ms: number;
  owner: string | null;
  players: string[];
}

interface StatsRow {
  accounts: number;
  pro: number;
  online: number;
  new_today: number;
  diving: number;
  live_rooms: number;
}

const PRO = `u.plan = 'pro' and (u.pro_until is null or u.pro_until > now())`;

/** Everything the owner's dashboard shows: counts, every account, and the rooms being played right now. */
export async function adminOverview(): Promise<AdminOverview> {
  const online = ONLINE_WINDOW_S;
  const connected = CONNECTED_WINDOW_S * 2;
  const [stats, users, rooms] = await Promise.all([
    sql<StatsRow>(
      `select
         (select count(*)::int from users) as accounts,
         (select count(*)::int from users u where ${PRO}) as pro,
         (select count(*)::int from users where last_seen_at > now() - ($1::float8 * interval '1 second')) as online,
         (select count(*)::int from users where created_at > now() - interval '1 day') as new_today,
         (select count(*)::int from players where last_seen_at > now() - ($2::float8 * interval '1 second')) as diving,
         (select count(distinct room_code)::int from players
           where last_seen_at > now() - ($2::float8 * interval '1 second')) as live_rooms`,
      [online, connected],
    ),
    sql<UserRow>(
      `select u.id, u.email, u.name, (${PRO}) as pro, u.friend_code,
              (extract(epoch from u.created_at) * 1000)::float8 as created_ms,
              (extract(epoch from u.last_seen_at) * 1000)::float8 as seen_ms,
              u.last_ip, u.last_country, u.last_city,
              (select array_agg(o.provider order by o.provider) from oauth_accounts o where o.user_id = u.id) as providers,
              (select count(*)::int from rooms r where r.user_id = u.id) as dives
         from users u
        order by u.last_seen_at desc nulls last, u.created_at desc
        limit $1`,
      [MAX_USERS],
    ),
    sql<RoomRow>(
      `select r.code, r.mode, r.phase, r.daily_day, r.decks,
              (extract(epoch from r.created_at) * 1000)::float8 as created_ms,
              u.email as owner,
              array_agg(p.name order by p.joined_at) as players
         from rooms r
         join players p on p.room_code = r.code and p.last_seen_at > now() - ($1::float8 * interval '1 second')
         left join users u on u.id = r.user_id
        group by r.code, u.email
        order by max(p.last_seen_at) desc
        limit $2`,
      [connected, MAX_ROOMS],
    ),
  ]);

  const now = Date.now();
  const s = stats[0];
  return {
    now,
    stats: {
      accounts: Number(s?.accounts ?? 0),
      pro: Number(s?.pro ?? 0),
      online: Number(s?.online ?? 0),
      newToday: Number(s?.new_today ?? 0),
      diving: Number(s?.diving ?? 0),
      liveRooms: Number(s?.live_rooms ?? 0),
    },
    users: users.map((row) => {
      const seen = row.seen_ms === null ? null : Number(row.seen_ms);
      return {
        id: row.id,
        email: row.email,
        name: row.name,
        plan: row.pro ? "pro" : "free",
        providers: row.providers ?? [],
        friendCode: row.friend_code,
        createdAt: Number(row.created_ms),
        lastSeenAt: seen,
        online: seen !== null && now - seen < online * 1000,
        lastIp: row.last_ip,
        lastCountry: row.last_country,
        lastCity: row.last_city,
        dives: Number(row.dives),
      };
    }),
    rooms: rooms.map((row) => ({
      code: row.code,
      mode: row.mode,
      phase: row.phase,
      daily: row.daily_day !== null,
      decks: (row.decks ?? []).map((deck) => deck.name),
      createdAt: Number(row.created_ms),
      owner: row.owner,
      players: row.players ?? [],
    })),
  };
}
