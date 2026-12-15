import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  ANSWER_GRACE_MS,
  CHAT_HISTORY,
  CONNECTED_WINDOW_S,
  DEFAULT_PARTY_LIVES,
  MAX_ANSWER_CHARS,
  MAX_ATTEMPTS,
  MAX_PARTY_PLAYERS,
  MAX_PLAYERS,
  MAX_PUBLIC_ROOMS,
  MIN_PARTY_PLAYERS,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  ROOM_TTL_DAYS,
} from "@/lib/game/constants";
import {
  buildPublicState,
  buildReview,
  nextTransition,
  type AnswerSnap,
  type PlayerSnap,
  type RoomSnap,
} from "@/lib/game/engine";
import { judgeTiered, tierPoints } from "@/lib/game/daily";
import { explanationOpen, explanationsOffered, wrongAttempts } from "@/lib/game/explain";
import { judge } from "@/lib/game/match";
import { burnFuse, newParty, passLantern, type PartyState } from "@/lib/game/party";
import { pickQuestions, shuffle } from "@/lib/game/pick";
import { pointsFor } from "@/lib/game/scoring";
import type {
  AvatarId,
  ChatMessage,
  DeckInfo,
  GameMode,
  Generator,
  Phase,
  PublicRoom,
  PublicState,
  Question,
  ReviewPayload,
  RoomCredentials,
  Verdict,
} from "@/lib/game/types";
import { sql } from "./db";

export class GameError extends Error {
  constructor(
    public readonly code:
      | "not_found"
      | "not_player"
      | "not_host"
      | "already_started"
      | "room_full"
      | "not_finished"
      | "too_late"
      | "bad_choice"
      | "need_players"
      | "not_your_turn"
      | "slow_down"
      | "already_played"
      | "not_revealed"
      | "explain_unavailable",
    public readonly status: number,
  ) {
    super(code);
  }
}

interface RoomRow {
  code: string;
  mode: GameMode;
  is_public: boolean;
  party: PartyState | null;
  phase: Phase;
  q_index: number;
  phase_started_ms: number | null;
  question_count: number;
  seconds_per_question: number;
  decks: DeckInfo[];
  generator: Generator;
  next_code: string | null;
  finished_ms: number | null;
  now_ms: number;
  question: Question | null;
  daily_day: number | null;
}

interface PlayerRow {
  id: string;
  name: string;
  avatar: AvatarId;
  is_host: boolean;
  connected: boolean;
}

interface AnswerRow {
  player_id: string;
  q_index: number;
  choice: number | null;
  text: string | null;
  correct: boolean;
  points: number;
  elapsed_ms: number;
  attempts: number;
  final: boolean;
  misses: string[] | null;
}

interface Snapshot {
  room: RoomSnap;
  players: PlayerSnap[];
  answers: AnswerSnap[];
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newId(bytes: number): string {
  return randomBytes(bytes).toString("hex");
}

function newRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export const normalizeCode = normalizeRoomCode;

async function loadSnapshot(code: string): Promise<Snapshot | null> {
  const [rooms, players, answers] = await Promise.all([
    sql<RoomRow>(
      `select code, mode, is_public, party, phase, q_index, question_count, seconds_per_question, decks, generator, next_code, daily_day,
              (extract(epoch from phase_started_at) * 1000)::float8 as phase_started_ms,
              (extract(epoch from finished_at) * 1000)::float8 as finished_ms,
              (extract(epoch from now()) * 1000)::float8 as now_ms,
              case when q_index >= 0
                   then questions -> (q_index % greatest(jsonb_array_length(questions), 1))
                   else null end as question
         from rooms where code = $1`,
      [code],
    ),
    sql<PlayerRow>(
      `select id, name, avatar, is_host,
              (last_seen_at > now() - ($2::float8 * interval '1 second')) as connected
         from players where room_code = $1 order by joined_at, id`,
      [code, CONNECTED_WINDOW_S],
    ),
    sql<AnswerRow>(
      `select player_id, q_index, choice, text, correct, points, elapsed_ms, attempts, final, misses
         from answers where room_code = $1`,
      [code],
    ),
  ]);
  const row = rooms[0];
  if (!row) return null;
  return {
    room: {
      code: row.code,
      mode: row.mode,
      isPublic: row.is_public,
      party: row.party,
      phase: row.phase,
      qIndex: row.q_index,
      phaseStartedAt: row.phase_started_ms === null ? null : Number(row.phase_started_ms),
      questionCount: row.question_count,
      secondsPerQuestion: row.seconds_per_question,
      decks: row.decks,
      generator: row.generator,
      nextCode: row.next_code,
      finishedAt: row.finished_ms === null ? null : Number(row.finished_ms),
      now: Number(row.now_ms),
      question: row.question,
      dailyDay: row.daily_day,
    },
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isHost: p.is_host,
      connected: p.connected,
    })),
    answers: answers.map((a) => ({
      playerId: a.player_id,
      qIndex: a.q_index,
      choice: a.choice,
      text: a.text,
      correct: a.correct,
      points: a.points,
      elapsedMs: a.elapsed_ms,
      attempts: a.attempts,
      final: a.final,
      misses: a.misses ?? [],
    })),
  };
}

/**
 * Loads the room and applies any phase change that is due. The update is a
 * compare-and-swap on (phase, q_index), so concurrent polls advance it once.
 */
async function loadAndTick(code: string): Promise<Snapshot | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const snap = await loadSnapshot(code);
    if (!snap) return null;
    const step = nextTransition(snap.room, snap.players, snap.answers);
    if (!step) return snap;
    await sql(
      `update rooms
          set phase = $2, q_index = $3, phase_started_at = now(),
              party = coalesce($6::jsonb, party),
              finished_at = case when $2 = 'finished' then now() else finished_at end
        where code = $1 and phase = $4 and q_index = $5`,
      [code, step.phase, step.qIndex, snap.room.phase, snap.room.qIndex, step.party ? JSON.stringify(step.party) : null],
    );
  }
  return loadSnapshot(code);
}

async function findPlayerId(code: string, token: string | null): Promise<string | null> {
  if (!token) return null;
  const rows = await sql<{ id: string }>(
    `select id from players where room_code = $1 and token_hash = $2`,
    [code, hashToken(token)],
  );
  return rows[0]?.id ?? null;
}

async function insertPlayer(
  code: string,
  name: string,
  avatar: AvatarId,
  isHost: boolean,
): Promise<RoomCredentials> {
  const playerId = newId(6);
  const token = newId(24);
  await sql(
    `insert into players (id, room_code, token_hash, name, avatar, is_host) values ($1, $2, $3, $4, $5, $6)`,
    [playerId, code, hashToken(token), name, avatar, isHost],
  );
  return { code, playerId, token };
}

export interface NewRoom {
  decks: DeckInfo[];
  /** PowerPoint files uploaded to open this room, counted against the plan. None for starters and rematches. */
  uploads?: number;
  questions: Question[];
  pool: Question[];
  generator: Generator;
  secondsPerQuestion: number;
  host: { name: string; avatar: AvatarId };
  mode?: GameMode;
  /** Party only: lives each diver starts with. */
  lives?: number;
  isPublic?: boolean;
  /** A Daily Dive room: which day, and the browser's random diver id. */
  daily?: { day: number; diver: string };
  /** The signed-in account opening the room: counted against its plan, and one Daily Dive a day. */
  userId?: string;
}

/** A line the room writes in its own chat. */
async function announce(code: string, kind: "open" | "join", playerId: string, name: string): Promise<void> {
  await sql(`insert into messages (room_code, player_id, kind, name) values ($1, $2, $3, $4)`, [
    code,
    playerId,
    kind,
    name,
  ]);
}

export async function createRoom(input: NewRoom): Promise<RoomCredentials> {
  await sql(`delete from rooms where created_at < now() - ($1::float8 * interval '1 day')`, [ROOM_TTL_DAYS]);
  const mode = input.mode ?? "classic";
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newRoomCode();
    const inserted = await sql<{ code: string }>(
      `insert into rooms (code, question_count, seconds_per_question, decks, questions, pool, generator,
                          mode, is_public, party, daily_day, daily_diver, user_id, deck_count)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8, $9, $10::jsonb, $11, $12, $13, $14)
       on conflict do nothing returning code`,
      [
        code,
        input.questions.length,
        input.secondsPerQuestion,
        JSON.stringify(input.decks),
        JSON.stringify(input.questions),
        JSON.stringify(input.pool),
        input.generator,
        mode,
        input.isPublic ?? false,
        mode === "party" ? JSON.stringify(newParty(input.lives ?? DEFAULT_PARTY_LIVES)) : null,
        input.daily?.day ?? null,
        input.daily?.diver ?? null,
        input.userId ?? null,
        input.uploads ?? 0,
      ],
    );
    if (inserted.length === 0 && input.daily) {
      const played = await sql(
        `select 1 from rooms where daily_day = $1 and (daily_diver = $2 or ($3::text is not null and user_id = $3))`,
        [input.daily.day, input.daily.diver, input.userId ?? null],
      );
      if (played.length > 0) throw new GameError("already_played", 409);
    }
    if (inserted.length > 0) {
      const credentials = await insertPlayer(code, input.host.name, input.host.avatar, true);
      await announce(code, "open", credentials.playerId, input.host.name);
      return credentials;
    }
  }
  throw new Error("could not allocate a room code");
}

export async function getState(code: string, token: string | null): Promise<PublicState | null> {
  const playerId = await findPlayerId(code, token);
  if (playerId) {
    // Throttled so a one-second poll does not mean a write per second.
    await sql(
      `update players set last_seen_at = now() where id = $1 and last_seen_at < now() - interval '3 seconds'`,
      [playerId],
    );
  }
  const [snap, chat] = await Promise.all([loadAndTick(code), playerId ? loadChat(code) : []]);
  if (!snap) return null;
  const state = buildPublicState(snap.room, snap.players, snap.answers, playerId, chat);
  if (state.daily && state.phase === "finished") {
    const score = (state.players.find((p) => p.id === playerId) ?? state.players[0])?.score ?? 0;
    Object.assign(state.daily, await dailyStanding(state.daily.day, score));
  }
  return state;
}

/** How a finished Daily Dive compares with every other one of the same day. */
async function dailyStanding(day: number, score: number): Promise<{ better: number | null; divers: number }> {
  const rows = await sql<{ below: number; tied: number; total: number }>(
    `with scores as (
       select coalesce(sum(a.points), 0) as score
         from rooms r left join answers a on a.room_code = r.code
        where r.daily_day = $1 and r.phase = 'finished'
        group by r.code)
     select count(*) filter (where score < $2)::int as below,
            count(*) filter (where score = $2)::int as tied,
            count(*)::int as total from scores`,
    [day, score],
  );
  const below = Number(rows[0]?.below ?? 0);
  // The diver's own room is one of the ties; the others count as half a win.
  const others = Math.max(0, Number(rows[0]?.tied ?? 0) - 1);
  const divers = Number(rows[0]?.total ?? 0);
  return { better: divers > 1 ? Math.round(((below + others / 2) / (divers - 1)) * 100) : null, divers };
}

async function loadChat(code: string): Promise<ChatMessage[]> {
  const rows = await sql<{
    id: number;
    player_id: string | null;
    kind: ChatMessage["kind"];
    name: string;
    text: string;
    at_ms: number;
  }>(
    `select id::int as id, player_id, kind, name, text,
            (extract(epoch from created_at) * 1000)::float8 as at_ms
       from messages where room_code = $1 order by id desc limit $2`,
    [code, CHAT_HISTORY],
  );
  return rows
    .map((row) => ({
      id: Number(row.id),
      kind: row.kind,
      playerId: row.player_id,
      name: row.name,
      text: row.text,
      at: Number(row.at_ms),
    }))
    .reverse();
}

/** Says a line in the room's chat. Only someone with a seat may talk. */
export async function postChat(code: string, token: string | null, text: string): Promise<PublicState> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  // Limited per seat, not per address: a whole class often shares one address.
  const recent = await sql<{ n: number }>(
    `select count(*)::int as n from messages
      where player_id = $1 and kind = 'chat' and created_at > now() - interval '10 seconds'`,
    [playerId],
  );
  if ((recent[0]?.n ?? 0) >= 6) throw new GameError("slow_down", 429);
  await sql(
    `insert into messages (room_code, player_id, kind, name, text)
     select $1, id, 'chat', name, $3 from players where id = $2`,
    [code, playerId, text],
  );
  const state = await getState(code, token);
  if (!state) throw new GameError("not_found", 404);
  return state;
}

/** Shows the room what the lantern's holder is typing. Anyone else's draft is dropped. */
export async function setDraft(code: string, token: string | null, qIndex: number, text: string): Promise<void> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  await sql(
    `update rooms set party = jsonb_set(party, '{draft}', to_jsonb($4::text))
      where code = $1 and mode = 'party' and phase = 'question' and q_index = $2
        and party ->> 'holderId' = $3`,
    [code, qIndex, playerId, text],
  );
}

/** Public rooms still waiting for divers, with someone in them right now. */
export async function listPublicRooms(): Promise<PublicRoom[]> {
  const rows = await sql<{
    code: string;
    mode: GameMode;
    decks: DeckInfo[];
    name: string;
    avatar: AvatarId;
    players: number;
  }>(
    `select r.code, r.mode, r.decks, h.name, h.avatar,
            (select count(*)::int from players p where p.room_code = r.code) as players
       from rooms r
       join players h on h.room_code = r.code and h.is_host
      where r.is_public and r.phase = 'lobby'
        and exists (
          select 1 from players a
           where a.room_code = r.code and a.last_seen_at > now() - ($1::float8 * interval '1 second'))
      order by r.created_at desc
      limit $2`,
    [CONNECTED_WINDOW_S * 2, MAX_PUBLIC_ROOMS],
  );
  return rows.map((row) => ({
    code: row.code,
    mode: row.mode,
    host: { name: row.name, avatar: row.avatar },
    players: Number(row.players),
    max: row.mode === "party" ? MAX_PARTY_PLAYERS : MAX_PLAYERS,
    decks: row.decks.map((deck) => deck.name),
  }));
}

/** The room a seat token belongs to, for inviting someone to it; null when the token has no seat there. */
export async function seatRoom(
  code: string,
  token: string | null,
): Promise<{ mode: GameMode; joinable: boolean } | null> {
  if (!(await findPlayerId(code, token))) return null;
  const rows = await sql<{ mode: GameMode; phase: Phase; daily_day: number | null }>(
    `select mode, phase, daily_day from rooms where code = $1`,
    [code],
  );
  const room = rows[0];
  return room ? { mode: room.mode, joinable: room.phase === "lobby" && room.daily_day === null } : null;
}

export async function joinRoom(code: string, rawName: string, avatar: AvatarId): Promise<RoomCredentials> {
  const snap = await loadSnapshot(code);
  if (!snap) throw new GameError("not_found", 404);
  if (snap.room.phase !== "lobby" || snap.room.dailyDay !== null) throw new GameError("already_started", 409);
  const seats = snap.room.mode === "party" ? MAX_PARTY_PLAYERS : MAX_PLAYERS;
  if (snap.players.length >= seats) throw new GameError("room_full", 409);

  const taken = new Set(snap.players.map((p) => p.name.toLowerCase()));
  let name = rawName;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${rawName} ${n}`;
  const credentials = await insertPlayer(code, name, avatar, false);
  await announce(code, "join", credentials.playerId, name);
  return credentials;
}

export async function startGame(code: string, token: string | null): Promise<PublicState> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const host = await sql<{ is_host: boolean }>(`select is_host from players where id = $1`, [playerId]);
  if (!host[0]?.is_host) throw new GameError("not_host", 403);

  // A lantern needs someone to be passed to.
  const seated = await sql<{ mode: GameMode; players: number }>(
    `select r.mode, (select count(*)::int from players p where p.room_code = r.code) as players
       from rooms r where r.code = $1`,
    [code],
  );
  if (seated[0]?.mode === "party" && Number(seated[0].players) < MIN_PARTY_PLAYERS) {
    throw new GameError("need_players", 409);
  }

  const started = await sql<{ code: string }>(
    `update rooms set phase = 'countdown', phase_started_at = now()
      where code = $1 and phase = 'lobby' returning code`,
    [code],
  );
  if (started.length === 0) {
    const exists = await sql(`select 1 from rooms where code = $1`, [code]);
    throw exists.length === 0 ? new GameError("not_found", 404) : new GameError("already_started", 409);
  }
  const state = await getState(code, token);
  if (!state) throw new GameError("not_found", 404);
  return state;
}

/** SQL for the list of wrong tries of a new answer row: the try in parameter `miss`, if it is one. */
function firstMiss(miss: string): string {
  return `case when ${miss}::text is null then '{}'::text[] else array[${miss}::text] end`;
}

/** SQL adding the try in parameter `miss` to the row's list, unless it is there already or the list is full. */
function nextMiss(miss: string, cap: string): string {
  return `case when ${miss}::text is null or ${miss}::text = any(answers.misses) or cardinality(answers.misses) >= ${cap}::int
               then answers.misses else array_append(answers.misses, ${miss}::text) end`;
}

/** What a player sends for the question on screen: an option, a typed answer, or a pass. */
export type Submission = { choice: number } | { text: string } | { pass: true };

export interface AnswerResult {
  state: PublicState;
  /** How the submission was judged. A wrong pick or a pass is "wrong". */
  verdict: Verdict;
}

export async function submitAnswer(
  code: string,
  token: string | null,
  qIndex: number,
  submission: Submission,
): Promise<AnswerResult> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const snap = await loadAndTick(code);
  if (!snap) throw new GameError("not_found", 404);

  const { room } = snap;
  const question = room.question;
  if (room.phase !== "question" || room.qIndex !== qIndex || !question || room.phaseStartedAt === null) {
    throw new GameError("too_late", 409);
  }
  if (room.mode === "party" && room.party) {
    const verdict = await submitPartyAnswer(room, room.party, question, playerId, submission);
    const state = await getState(code, token);
    if (!state) throw new GameError("not_found", 404);
    return { state, verdict };
  }
  const totalMs = room.secondsPerQuestion * 1000;
  const elapsedMs = Math.max(0, Math.round(room.now - room.phaseStartedAt));
  if (elapsedMs > totalMs + ANSWER_GRACE_MS) throw new GameError("too_late", 409);
  const elapsed = Math.min(elapsedMs, totalMs);

  let verdict: Verdict = "wrong";
  if (question.type === "open") {
    if ("choice" in submission) throw new GameError("bad_choice", 400);
    const text = "text" in submission ? submission.text : "";
    let tier: number | null = null;
    if ("text" in submission) {
      if (text === "") throw new GameError("bad_choice", 400);
      if (question.tiers) ({ verdict, tier } = judgeTiered(text, question.accept ?? [], question.tiers));
      else verdict = judge(text, question.accept ?? []).verdict;
    }
    const correct = verdict === "correct";
    // A daily answer is worth its rarity, however long it took.
    const points = tier !== null ? tierPoints(tier) : pointsFor(correct, elapsedMs, totalMs);
    // Each try replaces the last one until the answer is right, passed, or out of tries.
    // Wrong tries are also kept one by one, for "Why was I wrong?".
    await sql(
      `insert into answers (room_code, player_id, q_index, choice, text, correct, points, elapsed_ms, attempts, final, misses)
       values ($1, $2, $3, null, $4, $5, $6, $7, 1, $8, ${firstMiss("$10")})
       on conflict (player_id, q_index) do update
         set text = coalesce(excluded.text, answers.text), correct = excluded.correct, points = excluded.points,
             elapsed_ms = excluded.elapsed_ms, attempts = answers.attempts + 1,
             final = excluded.final or answers.attempts + 1 >= $9,
             misses = ${nextMiss("$10", "$9")}
       where answers.final = false`,
      [
        code,
        playerId,
        qIndex,
        text === "" ? null : text,
        correct,
        points,
        elapsed,
        correct || "pass" in submission || MAX_ATTEMPTS <= 1,
        MAX_ATTEMPTS,
        !correct && text !== "" ? text.slice(0, MAX_ANSWER_CHARS) : null,
      ],
    );
  } else {
    const choice = "choice" in submission ? submission.choice : -1;
    if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
      throw new GameError("bad_choice", 400);
    }
    const correct = choice === question.answer;
    verdict = correct ? "correct" : "wrong";
    // The first pick is final: a second submission changes nothing.
    await sql(
      `insert into answers (room_code, player_id, q_index, choice, correct, points, elapsed_ms)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (player_id, q_index) do nothing`,
      [code, playerId, qIndex, choice, correct, pointsFor(correct, elapsedMs, totalMs), elapsed],
    );
  }
  const state = await getState(code, token);
  if (!state) throw new GameError("not_found", 404);
  return { state, verdict };
}

/**
 * A party answer comes from the lantern's holder alone. A right answer passes
 * the lantern on; a wrong pick, or asking for another question, costs fuse; a
 * wrong typed answer may be tried again for as long as the lantern burns.
 */
async function submitPartyAnswer(
  room: RoomSnap,
  party: PartyState,
  question: Question,
  playerId: string,
  submission: Submission,
): Promise<Verdict> {
  if (party.holderId !== playerId) throw new GameError("not_your_turn", 409);

  let verdict: Verdict = "wrong";
  let choice: number | null = null;
  let text: string | null = null;
  if ("text" in submission) {
    if (question.type !== "open" || submission.text === "") throw new GameError("bad_choice", 400);
    text = submission.text;
    verdict = judge(text, question.accept ?? []).verdict;
  } else if ("choice" in submission) {
    choice = submission.choice;
    if (question.type === "open" || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
      throw new GameError("bad_choice", 400);
    }
    verdict = choice === question.answer ? "correct" : "wrong";
  }
  const correct = verdict === "correct";
  const settled = correct || text === null;

  if (settled) {
    // The swap on the question index is what makes the move happen once.
    const moved = await sql<{ code: string }>(
      `update rooms set q_index = q_index + 1, phase_started_at = now(), party = $3::jsonb
        where code = $1 and phase = 'question' and q_index = $2 returning code`,
      [room.code, room.qIndex, JSON.stringify(correct ? passLantern(party, room.now) : burnFuse(party))],
    );
    if (moved.length === 0) throw new GameError("too_late", 409);
  }
  await sql(
    `insert into answers (room_code, player_id, q_index, choice, text, correct, points, elapsed_ms, attempts, final, misses)
     values ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9, ${firstMiss("$11")})
     on conflict (player_id, q_index) do update
       set choice = excluded.choice, text = coalesce(excluded.text, answers.text), correct = excluded.correct,
           points = excluded.points, elapsed_ms = excluded.elapsed_ms, attempts = answers.attempts + 1,
           final = excluded.final, misses = ${nextMiss("$11", "$10")}
     where answers.final = false`,
    [
      room.code,
      playerId,
      room.qIndex,
      choice,
      text,
      correct,
      correct ? 1 : 0,
      Math.max(0, Math.round(room.now - (room.phaseStartedAt ?? room.now))),
      settled,
      // A holder may retry for as long as the fuse burns: only the first few misses are kept.
      MAX_ATTEMPTS,
      !correct && text !== null ? text.slice(0, MAX_ANSWER_CHARS) : null,
    ],
  );
  return verdict;
}

async function loadQuestions(code: string): Promise<{ questions: Question[]; pool: Question[] } | null> {
  const rows = await sql<{ questions: Question[]; pool: Question[] }>(
    `select questions, pool from rooms where code = $1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function getReview(code: string, token: string | null): Promise<ReviewPayload> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const snap = await loadAndTick(code);
  if (!snap) throw new GameError("not_found", 404);
  // The answer key stays sealed until the last reveal is over.
  if (snap.room.phase !== "finished") throw new GameError("not_finished", 409);
  const stored = await loadQuestions(code);
  const review = stored && buildReview(snap.room, stored.questions, snap.players, snap.answers, playerId);
  if (!review) throw new GameError("not_found", 404);
  return review;
}

/**
 * The question at `index` and the caller's own wrong answers to it, for
 * "Why was I wrong?". Refused until that question has been revealed, so the
 * answer key never comes out while it can still be answered.
 */
export async function missesToExplain(
  code: string,
  token: string | null,
  index: number,
): Promise<{ question: Question; attempts: string[] }> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const snap = await loadAndTick(code);
  if (!snap) throw new GameError("not_found", 404);
  if (!explanationsOffered(snap.room.generator)) throw new GameError("explain_unavailable", 403);
  if (!explanationOpen(snap.room, index)) throw new GameError("not_revealed", 409);
  const stored = await loadQuestions(code);
  const questions = stored?.questions ?? [];
  // A party deals its questions again in a loop; a classic dive has one per index.
  const question =
    snap.room.mode === "party"
      ? questions.length > 0 && index <= snap.room.qIndex
        ? questions[index % questions.length]
        : undefined
      : index < snap.room.questionCount
        ? questions[index]
        : undefined;
  if (!question) throw new GameError("not_found", 404);
  const answer = snap.answers.find((a) => a.playerId === playerId && a.qIndex === index);
  return { question, attempts: wrongAttempts(question, answer) };
}

/**
 * Opens a fresh room on the same decks, favouring questions the last game did
 * not use, and points the finished room at it so everyone can follow.
 */
export async function rematch(code: string, token: string | null, userId?: string): Promise<RoomCredentials> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const snap = await loadAndTick(code);
  if (!snap) throw new GameError("not_found", 404);
  const host = snap.players.find((p) => p.id === playerId);
  if (!host?.isHost) throw new GameError("not_host", 403);
  if (snap.room.phase !== "finished") throw new GameError("not_finished", 409);
  if (snap.room.dailyDay !== null) throw new GameError("already_played", 409);
  const stored = await loadQuestions(code);
  if (!stored) throw new GameError("not_found", 404);

  const party = snap.room.mode === "party";
  const next = await createRoom({
    decks: snap.room.decks,
    questions: party
      ? shuffle(stored.pool)
      : pickQuestions(stored.pool, snap.room.questionCount, new Set(stored.questions.map((q) => q.id))),
    pool: stored.pool,
    generator: snap.room.generator,
    secondsPerQuestion: snap.room.secondsPerQuestion,
    host: { name: host.name, avatar: host.avatar },
    mode: snap.room.mode,
    lives: snap.room.party?.startLives,
    isPublic: snap.room.isPublic,
    userId,
  });
  await sql(`update rooms set next_code = $2 where code = $1`, [code, next.code]);
  return next;
}
