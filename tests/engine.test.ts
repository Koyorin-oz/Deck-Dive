import { describe, expect, it } from "vitest";
import { ANSWER_GRACE_MS, COUNTDOWN_MS, REVEAL_MS, TRENCH_DEPTH_M } from "@/lib/game/constants";
import {
  buildPublicState,
  buildReview,
  nextTransition,
  type AnswerSnap,
  type PlayerSnap,
  type RoomSnap,
} from "@/lib/game/engine";
import { depthFor, pointsFor } from "@/lib/game/scoring";
import type { Question } from "@/lib/game/types";

const question: Question = {
  id: "q1",
  type: "mcq",
  prompt: "Which planet is the largest?",
  options: ["Mars", "Jupiter", "Venus", "Mercury"],
  answer: 1,
  explanation: "Jupiter is the largest planet.",
  source: { deck: "Astronomy", slide: 4 },
};

function room(overrides: Partial<RoomSnap> = {}): RoomSnap {
  return {
    code: "ABCDE",
    phase: "question",
    qIndex: 0,
    phaseStartedAt: 1_000_000,
    questionCount: 2,
    secondsPerQuestion: 25,
    decks: [{ name: "Astronomy", slides: 12 }],
    generator: "offline",
    nextCode: null,
    finishedAt: null,
    now: 1_000_000,
    question,
    ...overrides,
  };
}

const players: PlayerSnap[] = [
  { id: "p1", name: "Lina", avatar: "jelly", isHost: true, connected: true },
  { id: "p2", name: "Sam", avatar: "crab", isHost: false, connected: true },
];

function answer(playerId: string, qIndex: number, choice: number, points: number): AnswerSnap {
  return { playerId, qIndex, choice, correct: choice === question.answer, points, elapsedMs: 3000 };
}

describe("scoring", () => {
  it("gives full points for an instant right answer and half on the buzzer", () => {
    expect(pointsFor(true, 0, 25_000)).toBe(100);
    expect(pointsFor(true, 25_000, 25_000)).toBe(50);
    expect(pointsFor(true, 12_500, 25_000)).toBe(75);
  });

  it("gives nothing for a wrong answer, however fast", () => {
    expect(pointsFor(false, 0, 25_000)).toBe(0);
  });

  it("lands a perfect game on the trench floor whatever the length", () => {
    expect(depthFor(500, 5)).toBe(TRENCH_DEPTH_M);
    expect(depthFor(2000, 20)).toBe(TRENCH_DEPTH_M);
    expect(depthFor(0, 10)).toBe(0);
  });
});

describe("nextTransition", () => {
  it("does nothing in the lobby or once finished", () => {
    expect(nextTransition(room({ phase: "lobby", phaseStartedAt: null }), players, [])).toBeNull();
    expect(nextTransition(room({ phase: "finished" }), players, [])).toBeNull();
  });

  it("opens the first question when the countdown ends", () => {
    const counting = room({ phase: "countdown", qIndex: -1 });
    expect(nextTransition({ ...counting, now: counting.now + COUNTDOWN_MS - 1 }, players, [])).toBeNull();
    expect(nextTransition({ ...counting, now: counting.now + COUNTDOWN_MS }, players, [])).toEqual({
      phase: "question",
      qIndex: 0,
    });
  });

  it("reveals when the timer and its grace period are over", () => {
    const limit = 25_000 + ANSWER_GRACE_MS;
    expect(nextTransition(room({ now: 1_000_000 + limit - 1 }), players, [])).toBeNull();
    expect(nextTransition(room({ now: 1_000_000 + limit }), players, [])).toEqual({ phase: "reveal", qIndex: 0 });
  });

  it("reveals early once every connected player has answered", () => {
    expect(nextTransition(room(), players, [answer("p1", 0, 1, 90)])).toBeNull();
    expect(nextTransition(room(), players, [answer("p1", 0, 1, 90), answer("p2", 0, 0, 0)])).toEqual({
      phase: "reveal",
      qIndex: 0,
    });
  });

  it("does not wait for a player who dropped out", () => {
    const withDropout = [players[0], { ...players[1], connected: false }];
    expect(nextTransition(room(), withDropout, [answer("p1", 0, 1, 90)])).toEqual({ phase: "reveal", qIndex: 0 });
  });

  it("moves to the next question, then finishes after the last reveal", () => {
    const revealing = room({ phase: "reveal", now: 1_000_000 + REVEAL_MS });
    expect(nextTransition(revealing, players, [])).toEqual({ phase: "question", qIndex: 1 });
    expect(nextTransition({ ...revealing, qIndex: 1 }, players, [])).toEqual({ phase: "finished", qIndex: 1 });
  });
});

describe("buildPublicState", () => {
  const answers = [answer("p1", 0, 1, 90), answer("p2", 0, 0, 0)];

  it("never exposes the answer while the question is open", () => {
    const state = buildPublicState(room(), players, answers, "p1");
    expect(state.reveal).toBeNull();
    expect(JSON.stringify(state)).not.toContain("explanation");
    expect(state.question).toEqual({
      index: 0,
      type: "mcq",
      prompt: question.prompt,
      options: question.options,
    });
  });

  it("keeps scores frozen until the reveal, so they cannot leak who was right", () => {
    const open = buildPublicState(room(), players, answers, "p1");
    expect(open.players.map((p) => p.score)).toEqual([0, 0]);
    expect(open.players.every((p) => p.answered && p.last === null)).toBe(true);

    const revealed = buildPublicState(room({ phase: "reveal" }), players, answers, "p2");
    expect(revealed.players.map((p) => [p.name, p.score])).toEqual([
      ["Lina", 90],
      ["Sam", 0],
    ]);
    expect(revealed.reveal).toMatchObject({ answer: 1, counts: [1, 1, 0, 0] });
    expect(revealed.you).toEqual({ id: "p2", isHost: false, choice: 0 });
  });

  it("shows no question in the lobby and no identity to a spectator", () => {
    const state = buildPublicState(room({ phase: "lobby", qIndex: -1, phaseStartedAt: null }), players, [], null);
    expect(state.question).toBeNull();
    expect(state.you).toBeNull();
    expect(state.phaseEndsAt).toBeNull();
  });
});

describe("buildReview", () => {
  const second: Question = { ...question, id: "q2", prompt: "Which planet is closest to the Sun?", answer: 3 };
  const answers = [
    answer("p1", 0, 1, 90),
    answer("p2", 0, 0, 0),
    { ...answer("p2", 1, 3, 70), correct: true },
  ];
  const finished = room({ phase: "finished", qIndex: 1 });

  it("lists every question with the player's pick and the correction", () => {
    const review = buildReview(finished, [question, second], players, answers, "p1");
    expect(review).not.toBeNull();
    expect(review?.items.map((i) => [i.choice, i.correct])).toEqual([
      [1, true],
      [null, false],
    ]);
    expect(review?.items[1].answer).toBe(3);
    expect(review?.items[0].successRate).toBe(0.5);
    expect(review?.correctCount).toBe(1);
  });

  it("ranks players and names the winner", () => {
    const review = buildReview(finished, [question, second], players, answers, "p2");
    expect(review?.rank).toBe(2);
    expect(review?.winner?.name).toBe("Lina");
    expect(review?.score).toBe(70);
  });

  it("returns nothing for someone who was not in the room", () => {
    expect(buildReview(finished, [question, second], players, answers, "nope")).toBeNull();
  });
});
