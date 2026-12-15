import "server-only";
import { randomInt } from "node:crypto";
import {
  DM_PAGE,
  INVITE_TTL_MINUTES,
  MAX_FRIENDS,
  newFriendCode,
  ONLINE_WINDOW_S,
  orderPair,
  relationOf,
  requestStep,
  type Card,
  type DirectMessage,
  type FriendsList,
  type FriendshipRow,
  type Inbox,
  type Person,
  type Relation,
  type Thread,
} from "@/lib/game/friends";
import type { AvatarId, GameMode } from "@/lib/game/types";
import { sql } from "./db";
import { GameError, seatRoom } from "./store";

export class FriendError extends Error {
  constructor(
    public readonly code: "friend_not_found" | "self_friend" | "not_friends" | "no_request" | "friends_full",
    public readonly status: number,
  ) {
    super(code);
  }
}

interface UserRow {
  id: string;
  friend_code: string | null;
  name: string;
  avatar: AvatarId;
  online: boolean;
}

const PERSON_COLUMNS = `u.id, u.friend_code, u.name, u.avatar,
  coalesce(u.last_seen_at > now() - ($ONLINE::float8 * interval '1 second'), false) as online`;

/** Fills the window in for the presence test of a query. */
function withWindow(text: string, at: number): string {
  return text.replaceAll("$ONLINE", () => `$${at}`);
}

function person(row: UserRow): Person {
  return { code: row.friend_code ?? "", name: row.name, avatar: row.avatar, online: Boolean(row.online) };
}

async function userById(id: string): Promise<UserRow | null> {
  const rows = await sql<UserRow>(withWindow(`select ${PERSON_COLUMNS} from users u where u.id = $1`, 2), [
    id,
    ONLINE_WINDOW_S,
  ]);
  return rows[0] ?? null;
}

/** The account's own card. Accounts opened before friends existed get their code here, once. */
async function me(userId: string): Promise<Card> {
  const row = await userById(userId);
  if (!row) throw new GameError("not_found", 404);
  let code = row.friend_code;
  for (let attempt = 0; code === null && attempt < 5; attempt++) {
    const updated = await sql<{ friend_code: string }>(
      `update users set friend_code = coalesce(friend_code, $2) where id = $1
         and not exists (select 1 from users where friend_code = $2) returning friend_code`,
      [userId, newFriendCode(randomInt)],
    );
    code = updated[0]?.friend_code ?? null;
  }
  return { code: code ?? "", name: row.name, avatar: row.avatar };
}

async function userByCode(code: string): Promise<UserRow | null> {
  const rows = await sql<UserRow>(withWindow(`select ${PERSON_COLUMNS} from users u where u.friend_code = $1`, 2), [
    code,
    ONLINE_WINDOW_S,
  ]);
  return rows[0] ?? null;
}

async function friendshipOf(a: string, b: string): Promise<FriendshipRow | null> {
  const { low, high } = orderPair(a, b);
  const rows = await sql<FriendshipRow>(
    `select status, requested_by, blocked_by from friendships where user_low = $1 and user_high = $2`,
    [low, high],
  );
  return rows[0] ?? null;
}

/** The other account behind a code, and how the pair stands. Someone who blocked you is not found. */
async function other(userId: string, code: string): Promise<{ user: UserRow; relation: Relation }> {
  const user = await userByCode(code);
  if (!user) throw new FriendError("friend_not_found", 404);
  if (user.id === userId) throw new FriendError("self_friend", 400);
  const relation = relationOf(await friendshipOf(userId, user.id), userId);
  if (relation === "blocked_by_them") throw new FriendError("friend_not_found", 404);
  return { user, relation };
}

async function friend(userId: string, code: string): Promise<UserRow> {
  const { user, relation } = await other(userId, code);
  if (relation !== "friends") throw new FriendError("not_friends", 403);
  return user;
}

export async function sendRequest(userId: string, code: string): Promise<{ relation: Relation; person: Person }> {
  const { user, relation } = await other(userId, code);
  const { low, high } = orderPair(userId, user.id);
  const step = requestStep(relation);
  if (step === "create" || step === "unblock_and_create") {
    const counted = await sql<{ n: number }>(
      `select count(*)::int as n from friendships where (user_low = $1 or user_high = $1) and status <> 'blocked'`,
      [userId],
    );
    if (Number(counted[0]?.n ?? 0) >= MAX_FRIENDS) throw new FriendError("friends_full", 409);
  }
  switch (step) {
    case "create":
      await sql(
        `insert into friendships (user_low, user_high, status, requested_by) values ($1, $2, 'pending', $3)
         on conflict do nothing`,
        [low, high, userId],
      );
      break;
    case "unblock_and_create":
      await sql(
        `update friendships set status = 'pending', requested_by = $3, blocked_by = null, updated_at = now()
          where user_low = $1 and user_high = $2 and blocked_by = $3`,
        [low, high, userId],
      );
      break;
    case "accept":
      await sql(
        `update friendships set status = 'accepted', updated_at = now()
          where user_low = $1 and user_high = $2 and status = 'pending'`,
        [low, high],
      );
      break;
    case "hidden":
      throw new FriendError("friend_not_found", 404);
    case "already_friends":
    case "already_sent":
      break;
  }
  return { relation: relationOf(await friendshipOf(userId, user.id), userId), person: person(user) };
}

/** Accepts or declines a request someone sent. */
export async function respond(userId: string, code: string, accept: boolean): Promise<void> {
  const { user, relation } = await other(userId, code);
  if (relation !== "incoming") throw new FriendError("no_request", 404);
  const { low, high } = orderPair(userId, user.id);
  if (accept) {
    await sql(
      `update friendships set status = 'accepted', updated_at = now()
        where user_low = $1 and user_high = $2 and status = 'pending'`,
      [low, high],
    );
  } else {
    await sql(`delete from friendships where user_low = $1 and user_high = $2 and status = 'pending'`, [low, high]);
  }
}

/** Ends a friendship, or takes back a request not answered yet. */
export async function removeFriend(userId: string, code: string): Promise<void> {
  const { user } = await other(userId, code);
  const { low, high } = orderPair(userId, user.id);
  await sql(`delete from friendships where user_low = $1 and user_high = $2 and status <> 'blocked'`, [low, high]);
}

/** A block ends the friendship and its invites, and hides each from the other. */
export async function setBlock(userId: string, code: string, block: boolean): Promise<void> {
  const target = await userByCode(code);
  if (!target) throw new FriendError("friend_not_found", 404);
  if (target.id === userId) throw new FriendError("self_friend", 400);
  const { low, high } = orderPair(userId, target.id);
  if (!block) {
    await sql(`delete from friendships where user_low = $1 and user_high = $2 and blocked_by = $3`, [low, high, userId]);
    return;
  }
  // Someone who blocked you first keeps their block: theirs is the one that hides you.
  await sql(
    `insert into friendships (user_low, user_high, status, requested_by, blocked_by) values ($1, $2, 'blocked', $3, $3)
     on conflict (user_low, user_high) do update
       set status = 'blocked', requested_by = $3, blocked_by = $3, updated_at = now()
     where friendships.status <> 'blocked'`,
    [low, high, userId],
  );
  await sql(
    `delete from direct_messages where kind = 'invite'
      and least(sender_id, recipient_id) = $1 and greatest(sender_id, recipient_id) = $2`,
    [low, high],
  );
}

interface ListRow extends UserRow, FriendshipRow {
  since_ms: number;
  unread: number;
}

export async function listFriends(userId: string): Promise<FriendsList> {
  const rows = await sql<ListRow>(
    withWindow(
      `select ${PERSON_COLUMNS}, f.status, f.requested_by, f.blocked_by,
              (extract(epoch from f.updated_at) * 1000)::float8 as since_ms,
              (select count(*)::int from direct_messages d
                where d.recipient_id = $1 and d.sender_id = u.id and d.read_at is null) as unread
         from friendships f
         join users u on u.id = case when f.user_low = $1 then f.user_high else f.user_low end
        where f.user_low = $1 or f.user_high = $1
        order by f.updated_at desc`,
      2,
    ),
    [userId, ONLINE_WINDOW_S],
  );
  const list: FriendsList = { me: await me(userId), friends: [], incoming: [], outgoing: [], blocked: [] };
  for (const row of rows) {
    const entry = person(row);
    switch (relationOf(row, userId)) {
      case "friends":
        list.friends.push({ ...entry, unread: Number(row.unread) });
        break;
      case "incoming":
        list.incoming.push({ ...entry, at: Number(row.since_ms) });
        break;
      case "outgoing":
        list.outgoing.push({ ...entry, online: false, at: Number(row.since_ms) });
        break;
      case "blocked":
        list.blocked.push({ code: entry.code, name: entry.name, avatar: entry.avatar });
        break;
    }
  }
  return list;
}

/** What a signed-in page polls: unread messages, requests, invites. Counts as being online. */
export async function inbox(userId: string): Promise<Inbox> {
  // Throttled so a poll every few seconds is not a write every few seconds.
  await sql(
    `update users set last_seen_at = now()
      where id = $1 and (last_seen_at is null or last_seen_at < now() - interval '15 seconds')`,
    [userId],
  );
  const accepted = `exists (select 1 from friendships f
      where f.user_low = least(d.sender_id, d.recipient_id) and f.user_high = greatest(d.sender_id, d.recipient_id)
        and f.status = 'accepted')`;
  const [card, unreadRows, requestRows, inviteRows] = await Promise.all([
    me(userId),
    sql<{ friend_code: string; name: string; n: number }>(
      `select u.friend_code, u.name, count(*)::int as n from direct_messages d join users u on u.id = d.sender_id
        where d.recipient_id = $1 and d.read_at is null and ${accepted}
        group by u.friend_code, u.name`,
      [userId],
    ),
    sql<{ n: number }>(
      `select count(*)::int as n from friendships
        where (user_low = $1 or user_high = $1) and status = 'pending' and requested_by <> $1`,
      [userId],
    ),
    sql<UserRow & { message_id: number; room_code: string; mode: GameMode; at_ms: number; read: boolean }>(
      withWindow(
        `select ${PERSON_COLUMNS}, d.id as message_id, d.room_code, r.mode,
                (extract(epoch from d.created_at) * 1000)::float8 as at_ms, d.read_at is not null as read
           from direct_messages d
           join users u on u.id = d.sender_id
           join rooms r on r.code = d.room_code
          where d.recipient_id = $1 and d.kind = 'invite' and r.phase = 'lobby'
            and d.created_at > now() - ($3::float8 * interval '1 minute') and ${accepted}
          order by d.id desc limit 10`,
        2,
      ),
      [userId, ONLINE_WINDOW_S, INVITE_TTL_MINUTES],
    ),
  ]);
  const threads = unreadRows.map((row) => ({ code: row.friend_code, name: row.name, unread: Number(row.n) }));
  return {
    me: card,
    unread: threads.reduce((sum, entry) => sum + entry.unread, 0),
    threads,
    requests: Number(requestRows[0]?.n ?? 0),
    invites: inviteRows.map((row) => ({
      id: Number(row.message_id),
      from: person(row),
      room: row.room_code,
      mode: row.mode,
      at: Number(row.at_ms),
      read: Boolean(row.read),
    })),
  };
}

interface MessageRow {
  id: number;
  sender_id: string;
  kind: "text" | "invite";
  body: string;
  room_code: string | null;
  at_ms: number;
  live: boolean;
}

function message(row: MessageRow, userId: string): DirectMessage {
  return {
    id: Number(row.id),
    mine: row.sender_id === userId,
    kind: row.kind,
    body: row.body,
    room: row.room_code,
    at: Number(row.at_ms),
    live: Boolean(row.live),
  };
}

const MESSAGE_COLUMNS = `d.id, d.sender_id, d.kind, d.body, d.room_code,
  (extract(epoch from d.created_at) * 1000)::float8 as at_ms,
  coalesce(d.kind = 'invite' and r.phase = 'lobby'
    and d.created_at > now() - (${INVITE_TTL_MINUTES} * interval '1 minute'), false) as live`;

/**
 * A page of the conversation with a friend: the latest messages, the ones
 * before `before`, or the ones after `after` for a poll. Reading it marks it read.
 */
export async function thread(userId: string, code: string, page: { before?: number; after?: number }): Promise<Thread> {
  const user = await friend(userId, code);
  const { low, high } = orderPair(userId, user.id);
  const pair = `least(d.sender_id, d.recipient_id) = $1 and greatest(d.sender_id, d.recipient_id) = $2`;
  let rows: MessageRow[];
  let more = false;
  if (page.after !== undefined) {
    rows = await sql<MessageRow>(
      `select ${MESSAGE_COLUMNS} from direct_messages d left join rooms r on r.code = d.room_code
        where ${pair} and d.id > $3 order by d.id asc limit 100`,
      [low, high, page.after],
    );
  } else {
    const latest = await sql<MessageRow>(
      `select ${MESSAGE_COLUMNS} from direct_messages d left join rooms r on r.code = d.room_code
        where ${pair} and ($3::bigint is null or d.id < $3) order by d.id desc limit $4`,
      [low, high, page.before ?? null, DM_PAGE + 1],
    );
    more = latest.length > DM_PAGE;
    rows = latest.slice(0, DM_PAGE).reverse();
  }
  await sql(
    `update direct_messages set read_at = now() where recipient_id = $1 and sender_id = $2 and read_at is null`,
    [userId, user.id],
  );
  return { friend: person(user), messages: rows.map((row) => message(row, userId)), more };
}

export async function sendMessage(userId: string, code: string, text: string): Promise<DirectMessage> {
  const user = await friend(userId, code);
  const rows = await sql<MessageRow>(
    `insert into direct_messages (sender_id, recipient_id, kind, body) values ($1, $2, 'text', $3)
     returning id, sender_id, kind, body, room_code, (extract(epoch from created_at) * 1000)::float8 as at_ms, false as live`,
    [userId, user.id, text],
  );
  return message(rows[0], userId);
}

export async function markRead(userId: string, code: string): Promise<void> {
  const user = await friend(userId, code);
  await sql(
    `update direct_messages set read_at = now() where recipient_id = $1 and sender_id = $2 and read_at is null`,
    [userId, user.id],
  );
}

/**
 * Invites a friend to a room. The seat token proves the inviter is in it, and
 * the room must still be waiting for divers. Inviting twice sends one invite.
 */
export async function inviteToRoom(
  userId: string,
  code: string,
  room: string,
  seatToken: string | null,
): Promise<{ sent: boolean }> {
  const seat = await seatRoom(room, seatToken);
  if (!seat) throw new GameError("not_player", 403);
  if (!seat.joinable) throw new GameError("already_started", 409);
  const user = await friend(userId, code);
  const inserted = await sql(
    `insert into direct_messages (sender_id, recipient_id, kind, room_code)
     select $1, $2, 'invite', $3
      where not exists (select 1 from direct_messages
                         where sender_id = $1 and recipient_id = $2 and kind = 'invite' and room_code = $3
                           and created_at > now() - ($4::float8 * interval '1 minute'))
     returning id`,
    [userId, user.id, room, INVITE_TTL_MINUTES],
  );
  return { sent: inserted.length > 0 };
}

/** The name and creature friends see: the ones the account plays under. */
export async function updateProfile(userId: string, name: string, avatar: AvatarId): Promise<void> {
  await sql(`update users set name = $2, avatar = $3 where id = $1`, [userId, name, avatar]);
}
