import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  ANSWER_GRACE_MS,
  CONNECTED_WINDOW_S,
  MAX_ATTEMPTS,
  MAX_PLAYERS,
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
import { judge } from "@/lib/game/match";
import { pickQuestions } from "@/lib/game/pick";
import { pointsFor } from "@/lib/game/scoring";
import type {
  AvatarId,
  DeckInfo,
  Generator,
  Phase,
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
      | "bad_choice",
    public readonly status: number,
  ) {
    super(code);
  }
}

interface RoomRow {
  code: string;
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
      `select code, phase, q_index, question_count, seconds_per_question, decks, generator, next_code,
              (extract(epoch from phase_started_at) * 1000)::float8 as phase_started_ms,
              (extract(epoch from finished_at) * 1000)::float8 as finished_ms,
              (extract(epoch from now()) * 1000)::float8 as now_ms,
              case when q_index >= 0 then questions -> q_index else null end as question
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
      `select player_id, q_index, choice, text, correct, points, elapsed_ms, attempts, final
         from answers where room_code = $1`,
      [code],
    ),
  ]);
  const row = rooms[0];
  if (!row) return null;
  return {
    room: {
      code: row.code,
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
              finished_at = case when $2 = 'finished' then now() else finished_at end
        where code = $1 and phase = $4 and q_index = $5`,
      [code, step.phase, step.qIndex, snap.room.phase, snap.room.qIndex],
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
  questions: Question[];
  pool: Question[];
  generator: Generator;
  secondsPerQuestion: number;
  host: { name: string; avatar: AvatarId };
}

export async function createRoom(input: NewRoom): Promise<RoomCredentials> {
  await sql(`delete from rooms where created_at < now() - ($1::float8 * interval '1 day')`, [ROOM_TTL_DAYS]);
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newRoomCode();
    const inserted = await sql<{ code: string }>(
      `insert into rooms (code, question_count, seconds_per_question, decks, questions, pool, generator)
       values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7)
       on conflict (code) do nothing returning code`,
      [
        code,
        input.questions.length,
        input.secondsPerQuestion,
        JSON.stringify(input.decks),
        JSON.stringify(input.questions),
        JSON.stringify(input.pool),
        input.generator,
      ],
    );
    if (inserted.length > 0) return insertPlayer(code, input.host.name, input.host.avatar, true);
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
  const snap = await loadAndTick(code);
  if (!snap) return null;
  return buildPublicState(snap.room, snap.players, snap.answers, playerId);
}

export async function joinRoom(code: string, rawName: string, avatar: AvatarId): Promise<RoomCredentials> {
  const snap = await loadSnapshot(code);
  if (!snap) throw new GameError("not_found", 404);
  if (snap.room.phase !== "lobby") throw new GameError("already_started", 409);
  if (snap.players.length >= MAX_PLAYERS) throw new GameError("room_full", 409);

  const taken = new Set(snap.players.map((p) => p.name.toLowerCase()));
  let name = rawName;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${rawName} ${n}`;
  return insertPlayer(code, name, avatar, false);
}

export async function startGame(code: string, token: string | null): Promise<PublicState> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const host = await sql<{ is_host: boolean }>(`select is_host from players where id = $1`, [playerId]);
  if (!host[0]?.is_host) throw new GameError("not_host", 403);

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
  const totalMs = room.secondsPerQuestion * 1000;
  const elapsedMs = Math.max(0, Math.round(room.now - room.phaseStartedAt));
  if (elapsedMs > totalMs + ANSWER_GRACE_MS) throw new GameError("too_late", 409);
  const elapsed = Math.min(elapsedMs, totalMs);

  let verdict: Verdict = "wrong";
  if (question.type === "open") {
    if ("choice" in submission) throw new GameError("bad_choice", 400);
    const text = "text" in submission ? submission.text : "";
    if ("text" in submission) {
      if (text === "") throw new GameError("bad_choice", 400);
      verdict = judge(text, question.accept ?? []).verdict;
    }
    const correct = verdict === "correct";
    // Each try replaces the last one until the answer is right, passed, or out of tries.
    await sql(
      `insert into answers (room_code, player_id, q_index, choice, text, correct, points, elapsed_ms, attempts, final)
       values ($1, $2, $3, null, $4, $5, $6, $7, 1, $8)
       on conflict (player_id, q_index) do update
         set text = coalesce(excluded.text, answers.text), correct = excluded.correct, points = excluded.points,
             elapsed_ms = excluded.elapsed_ms, attempts = answers.attempts + 1,
             final = excluded.final or answers.attempts + 1 >= $9
       where answers.final = false`,
      [
        code,
        playerId,
        qIndex,
        text === "" ? null : text,
        correct,
        pointsFor(correct, elapsedMs, totalMs),
        elapsed,
        correct || "pass" in submission || MAX_ATTEMPTS <= 1,
        MAX_ATTEMPTS,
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
 * Opens a fresh room on the same decks, favouring questions the last game did
 * not use, and points the finished room at it so everyone can follow.
 */
export async function rematch(code: string, token: string | null): Promise<RoomCredentials> {
  const playerId = await findPlayerId(code, token);
  if (!playerId) throw new GameError("not_player", 401);
  const snap = await loadAndTick(code);
  if (!snap) throw new GameError("not_found", 404);
  const host = snap.players.find((p) => p.id === playerId);
  if (!host?.isHost) throw new GameError("not_host", 403);
  if (snap.room.phase !== "finished") throw new GameError("not_finished", 409);
  const stored = await loadQuestions(code);
  if (!stored) throw new GameError("not_found", 404);

  const next = await createRoom({
    decks: snap.room.decks,
    questions: pickQuestions(stored.pool, snap.room.questionCount, new Set(stored.questions.map((q) => q.id))),
    pool: stored.pool,
    generator: snap.room.generator,
    secondsPerQuestion: snap.room.secondsPerQuestion,
    host: { name: host.name, avatar: host.avatar },
  });
  await sql(`update rooms set next_code = $2 where code = $1`, [code, next.code]);
  return next;
}
