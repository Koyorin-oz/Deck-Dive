import { ANSWER_GRACE_MS, COUNTDOWN_MS, PARTY_HOT_MS, POP_MS, REVEAL_MS } from "./constants";
import { nextDailyAt } from "./daily";
import { wrongAttempts } from "./explain";
import { hintFor } from "./match";
import { afloat, beginParty, partyRanking, popLantern, relight, type PartyState } from "./party";
import { depthFor } from "./scoring";
import type {
  AvatarId,
  ChatMessage,
  DeckInfo,
  GameMode,
  Generator,
  Phase,
  PublicParty,
  PublicPlayer,
  PublicState,
  Question,
  ReviewItem,
  ReviewPayload,
} from "./types";

export interface RoomSnap {
  code: string;
  mode: GameMode;
  isPublic: boolean;
  /** The lantern, the lives and the fuse of a party. Null in a classic dive. */
  party: PartyState | null;
  phase: Phase;
  qIndex: number;
  phaseStartedAt: number | null;
  questionCount: number;
  secondsPerQuestion: number;
  decks: DeckInfo[];
  generator: Generator;
  nextCode: string | null;
  finishedAt: number | null;
  /** Database clock, in ms. Every deadline is judged against it. */
  now: number;
  /** The question on screen, answer included. Never sent to clients as is. */
  question: Question | null;
  /** The number of the Daily Dive this room plays, or null for any other room. */
  dailyDay: number | null;
}

export interface PlayerSnap {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  connected: boolean;
}

export interface AnswerSnap {
  playerId: string;
  qIndex: number;
  /** The option picked, or null for a typed answer. */
  choice: number | null;
  /** The last answer typed, or null for a picked option. */
  text: string | null;
  correct: boolean;
  points: number;
  elapsedMs: number;
  attempts: number;
  /** False while the player may still try again: such a row does not count yet. */
  final: boolean;
  /** Open questions: every wrong try, oldest first, up to the try limit. */
  misses?: string[];
}

export interface Transition {
  phase: Phase;
  qIndex: number;
  /** Party only: the state of the lantern after the step. */
  party?: PartyState;
}

/**
 * The game has no server-side timers: whoever polls next moves the room on
 * when a deadline has passed. Returns the step to take now, or null.
 */
export function nextTransition(
  room: RoomSnap,
  players: PlayerSnap[],
  answers: AnswerSnap[],
  random: () => number = Math.random,
): Transition | null {
  if (room.phaseStartedAt === null) return null;
  const elapsed = room.now - room.phaseStartedAt;
  if (room.mode === "party" && room.party) return partyTransition(room, room.party, players, elapsed, random);

  if (room.phase === "countdown") {
    return elapsed >= COUNTDOWN_MS ? { phase: "question", qIndex: 0 } : null;
  }

  if (room.phase === "question") {
    const timeUp = elapsed >= room.secondsPerQuestion * 1000 + ANSWER_GRACE_MS;
    const answered = new Set(
      answers.filter((a) => a.qIndex === room.qIndex && a.final).map((a) => a.playerId),
    );
    const connected = players.filter((p) => p.connected);
    const everyoneIn = connected.length > 0 && connected.every((p) => answered.has(p.id));
    return timeUp || everyoneIn ? { phase: "reveal", qIndex: room.qIndex } : null;
  }

  if (room.phase === "reveal") {
    if (elapsed < REVEAL_MS) return null;
    return room.qIndex + 1 < room.questionCount
      ? { phase: "question", qIndex: room.qIndex + 1 }
      : { phase: "finished", qIndex: room.qIndex };
  }

  return null;
}

/**
 * A party has no clock on the question: the lantern goes out on its hidden
 * fuse, or at once when its holder has left the room. A right answer moves
 * it on from the store, not from here.
 */
function partyTransition(
  room: RoomSnap,
  party: PartyState,
  players: PlayerSnap[],
  elapsed: number,
  random: () => number,
): Transition | null {
  if (room.phase === "countdown") {
    if (elapsed < COUNTDOWN_MS) return null;
    const present = players.filter((p) => p.connected);
    const candidates = present.length > 0 ? present : players;
    const first = candidates[Math.floor(random() * candidates.length)];
    return {
      phase: "question",
      qIndex: 0,
      party: beginParty(party, players.map((p) => p.id), first?.id ?? null, room.secondsPerQuestion, room.now, random),
    };
  }

  if (room.phase === "question") {
    const holder = players.find((p) => p.id === party.holderId);
    const burnt = party.fuseEndsAt !== null && room.now >= party.fuseEndsAt;
    if (!burnt && holder?.connected) return null;
    return { phase: "reveal", qIndex: room.qIndex, party: popLantern(party) };
  }

  if (room.phase === "reveal") {
    if (elapsed < POP_MS) return null;
    const next = relight(party, room.secondsPerQuestion, room.now, random);
    return next
      ? { phase: "question", qIndex: room.qIndex + 1, party: next }
      : { phase: "finished", qIndex: room.qIndex };
  }

  return null;
}

export function phaseEndsAt(room: RoomSnap): number | null {
  if (room.phaseStartedAt === null) return null;
  if (room.phase === "countdown") return room.phaseStartedAt + COUNTDOWN_MS;
  if (room.mode === "party") return room.phase === "reveal" ? room.phaseStartedAt + POP_MS : null;
  if (room.phase === "question") return room.phaseStartedAt + room.secondsPerQuestion * 1000;
  if (room.phase === "reveal") return room.phaseStartedAt + REVEAL_MS;
  return null;
}

/** Whether the current question's outcome may be shown. */
function outcomeVisible(phase: Phase): boolean {
  return phase === "reveal" || phase === "finished";
}

/**
 * Scores as players may see them: points for the question on screen stay
 * hidden until the reveal, so a moving score never gives the answer away.
 */
export function visibleScores(room: RoomSnap, answers: AnswerSnap[]): Map<string, number> {
  const scores = new Map<string, number>();
  const includeCurrent = outcomeVisible(room.phase);
  for (const a of answers) {
    if (a.qIndex > room.qIndex) continue;
    if (a.qIndex === room.qIndex && !includeCurrent) continue;
    scores.set(a.playerId, (scores.get(a.playerId) ?? 0) + a.points);
  }
  return scores;
}

export function buildPublicState(
  room: RoomSnap,
  players: PlayerSnap[],
  answers: AnswerSnap[],
  youId: string | null,
  chat: ChatMessage[] = [],
): PublicState {
  const party = room.mode === "party" ? room.party : null;
  const started = party !== null && party.order.length > 0;
  const scores = visibleScores(room, answers);
  const live = room.phase === "question" || room.phase === "reveal";
  // Once the timer is out, the last try stands, even if tries were left.
  const over = room.phase !== "question";
  const current = live
    ? answers.filter((a) => a.qIndex === room.qIndex).map((a) => (over ? { ...a, final: true } : a))
    : [];
  const currentByPlayer = new Map(current.map((a) => [a.playerId, a]));
  const settled = current.filter((a) => a.final);

  const publicPlayers: PublicPlayer[] = players.map((p) => {
    const score = scores.get(p.id) ?? 0;
    const answer = currentByPlayer.get(p.id);
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isHost: p.isHost,
      connected: p.connected,
      score,
      depth: party ? 0 : depthFor(score, room.questionCount),
      lives: party ? (started ? (party.lives[p.id] ?? 0) : party.startLives) : null,
      out: started && (party.lives[p.id] ?? 0) === 0,
      answered: party ? false : (answer?.final ?? false),
      last:
        room.phase === "reveal" && !party
          ? { correct: (answer?.final && answer.correct) ?? false, points: answer?.points ?? 0 }
          : null,
    };
  });
  // Stable sort: ties keep join order. A party keeps everyone in their seat.
  if (!party) publicPlayers.sort((a, b) => b.score - a.score);
  const finalOrder = party && room.phase === "finished" ? partyRanking(party, players.map((p) => p.id)) : [];
  const publicParty: PublicParty | null = party
    ? {
        lives: party.startLives,
        holderId: live ? party.holderId : null,
        hot: room.phase === "question" && party.fuseEndsAt !== null && party.fuseEndsAt - room.now <= PARTY_HOT_MS,
        draft: room.phase === "question" ? party.draft : "",
        alive: started ? afloat(party).length : players.length,
        popped:
          room.phase === "reveal" && party.popped
            ? { id: party.popped, out: (party.lives[party.popped] ?? 0) === 0 }
            : null,
        winnerId: finalOrder[0] ?? null,
        ranking: finalOrder,
      }
    : null;

  const you = youId ? players.find((p) => p.id === youId) : undefined;
  const question = live && room.question ? room.question : null;
  const mine = you ? currentByPlayer.get(you.id) : undefined;
  const misses = [
    ...new Set(
      settled
        .filter((a) => !a.correct && a.text !== null && a.text.trim() !== "")
        .map((a) => a.text!.trim()),
    ),
  ].slice(0, 5);

  return {
    now: room.now,
    code: room.code,
    mode: room.mode,
    daily:
      room.dailyDay === null
        ? null
        : {
            day: room.dailyDay,
            nextAt: nextDailyAt(room.now),
            rounds:
              room.phase === "finished" && you
                ? Array.from(
                    { length: room.questionCount },
                    (_, index) => answers.find((a) => a.playerId === you.id && a.qIndex === index)?.points ?? 0,
                  )
                : [],
            better: null,
            divers: 0,
          },
    isPublic: room.isPublic,
    phase: room.phase,
    phaseStartedAt: room.phaseStartedAt,
    phaseEndsAt: phaseEndsAt(room),
    qIndex: room.qIndex,
    questionCount: room.questionCount,
    secondsPerQuestion: room.secondsPerQuestion,
    decks: room.decks,
    generator: room.generator,
    players: publicPlayers,
    you: you
      ? {
          id: you.id,
          isHost: you.isHost,
          choice: mine?.choice ?? null,
          text: mine?.text ?? null,
          attempts: mine?.attempts ?? 0,
          locked: mine?.final ?? false,
          // A typed answer is judged on the spot; a picked one waits for the reveal.
          correct: question?.type === "open" && mine?.final ? mine.correct : null,
          hint:
            room.phase === "question" &&
            question?.type === "open" &&
            !question.tiers &&
            mine &&
            !mine.final &&
            question.accept?.[0]
              ? hintFor(question.accept[0], mine.attempts)
              : null,
        }
      : null,
    question: question
      ? {
          index: room.qIndex,
          type: question.type,
          prompt: question.prompt,
          options: question.options,
        }
      : null,
    reveal:
      room.phase === "reveal" && question
        ? {
            answer: question.answer,
            answerText: question.type === "open" ? (question.accept?.[0] ?? null) : null,
            explanation: question.explanation,
            source: question.source,
            counts: question.options.map((_, i) => settled.filter((a) => a.choice === i).length),
            right: settled.filter((a) => a.correct).length,
            misses,
          }
        : null,
    party: publicParty,
    chat: you ? chat : [],
    nextCode: room.nextCode,
  };
}

/** Final ranking: score first, join order on ties. */
export function ranking(players: PlayerSnap[], answers: AnswerSnap[]): { player: PlayerSnap; score: number }[] {
  const totals = new Map<string, number>();
  for (const a of answers) totals.set(a.playerId, (totals.get(a.playerId) ?? 0) + a.points);
  return players
    .map((player) => ({ player, score: totals.get(player.id) ?? 0 }))
    .sort((a, b) => b.score - a.score);
}

export function buildReview(
  room: RoomSnap,
  questions: Question[],
  players: PlayerSnap[],
  answers: AnswerSnap[],
  playerId: string,
): ReviewPayload | null {
  const player = players.find((p) => p.id === playerId);
  if (!player) return null;
  if (room.mode === "party" && room.party) return buildPartyReview(room, room.party, questions, players, answers, player);

  const ranked = ranking(players, answers);
  const position = ranked.findIndex((r) => r.player.id === playerId);
  const score = ranked[position]?.score ?? 0;
  const mine = new Map(answers.filter((a) => a.playerId === playerId).map((a) => [a.qIndex, a]));
  const top = ranked[0];

  const items: ReviewItem[] = questions.map((q, index) => {
    const all = answers.filter((a) => a.qIndex === index);
    const answer = mine.get(index);
    return {
      index,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      accept: q.accept ?? [],
      explanation: q.explanation,
      source: q.source,
      choice: answer?.choice ?? null,
      text: answer?.text ?? null,
      misses: wrongAttempts(q, answer),
      correct: answer?.correct ?? false,
      points: answer?.points ?? 0,
      elapsedMs: answer?.elapsedMs ?? null,
      successRate: players.length > 0 ? all.filter((a) => a.correct).length / players.length : 0,
      counts: q.options.map((_, i) => all.filter((a) => a.choice === i).length),
      askedTo: null,
    };
  });

  return {
    code: room.code,
    mode: room.mode,
    decks: room.decks,
    generator: room.generator,
    questionCount: room.questionCount,
    secondsPerQuestion: room.secondsPerQuestion,
    finishedAt: room.finishedAt,
    player: { id: player.id, name: player.name, avatar: player.avatar, isHost: player.isHost },
    rank: position + 1,
    playerCount: players.length,
    score,
    depth: depthFor(score, room.questionCount),
    correctCount: items.filter((i) => i.correct).length,
    winner: top
      ? {
          name: top.player.name,
          avatar: top.player.avatar,
          score: top.score,
          depth: depthFor(top.score, room.questionCount),
        }
      : null,
    items,
  };
}

/**
 * The sheet of a party lists every question the lantern stopped on, with what
 * its holder answered: the ones put to someone else are worth revising too.
 */
function buildPartyReview(
  room: RoomSnap,
  party: PartyState,
  questions: Question[],
  players: PlayerSnap[],
  answers: AnswerSnap[],
  player: PlayerSnap,
): ReviewPayload {
  const order = partyRanking(party, players.map((p) => p.id));
  const rights = (id: string) => answers.filter((a) => a.playerId === id && a.correct).length;
  const byId = new Map(players.map((p) => [p.id, p]));
  const top = byId.get(order[0] ?? "");

  const items: ReviewItem[] = questions.length === 0 ? [] : party.turns.slice(0, room.qIndex + 1).map((holderId, index) => {
    const q = questions[index % questions.length];
    const answer = answers.find((a) => a.qIndex === index && a.playerId === holderId);
    const correct = answer?.correct ?? false;
    return {
      index,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      accept: q.accept ?? [],
      explanation: q.explanation,
      source: q.source,
      choice: answer?.choice ?? null,
      text: answer?.text ?? null,
      misses: holderId === player.id ? wrongAttempts(q, answer) : [],
      correct,
      points: 0,
      elapsedMs: answer?.elapsedMs ?? null,
      successRate: correct ? 1 : 0,
      counts: q.options.map((_, i) => (answer?.choice === i ? 1 : 0)),
      askedTo: holderId === player.id ? null : (byId.get(holderId)?.name ?? "?"),
    };
  });

  const score = rights(player.id);
  return {
    code: room.code,
    mode: room.mode,
    decks: room.decks,
    generator: room.generator,
    questionCount: items.length,
    secondsPerQuestion: room.secondsPerQuestion,
    finishedAt: room.finishedAt,
    player: { id: player.id, name: player.name, avatar: player.avatar, isHost: player.isHost },
    rank: order.indexOf(player.id) + 1,
    playerCount: players.length,
    score,
    depth: 0,
    correctCount: score,
    winner: top ? { name: top.name, avatar: top.avatar, score: rights(top.id), depth: 0 } : null,
    items,
  };
}
