import { describe, expect, it } from "vitest";
import {
  COUNTDOWN_MS,
  PARTY_BURN_MS,
  PARTY_FLOOR_FUSE_MS,
  PARTY_FUSE_STEP_MS,
  PARTY_HOT_MS,
  PARTY_MIN_FUSE_MS,
  POP_MS,
} from "@/lib/game/constants";
import {
  buildPublicState,
  buildReview,
  nextTransition,
  type AnswerSnap,
  type PlayerSnap,
  type RoomSnap,
} from "@/lib/game/engine";
import {
  afloat,
  beginParty,
  burnFuse,
  fuseMs,
  newParty,
  nextHolder,
  partyRanking,
  passLantern,
  popLantern,
  relight,
  type PartyState,
} from "@/lib/game/party";
import type { Question } from "@/lib/game/types";

const NOW = 1_000_000;
const ids = ["p1", "p2", "p3"];
const half = () => 0.5;

const players: PlayerSnap[] = [
  { id: "p1", name: "Lina", avatar: "jelly", isHost: true, connected: true },
  { id: "p2", name: "Sam", avatar: "crab", isHost: false, connected: true },
  { id: "p3", name: "Noor", avatar: "octo", isHost: false, connected: true },
];

const questions: Question[] = [
  {
    id: "q1",
    type: "open",
    prompt: "Which planet is known as the Red Planet?",
    options: [],
    answer: -1,
    accept: ["Mars"],
    explanation: "Iron oxide gives Mars its colour.",
    source: null,
  },
  {
    id: "q2",
    type: "mcq",
    prompt: "Which planet is the largest?",
    options: ["Mars", "Jupiter", "Venus", "Mercury"],
    answer: 1,
    accept: [],
    explanation: "Jupiter is the largest planet.",
    source: null,
  },
];

function started(lives = 2): PartyState {
  return beginParty(newParty(lives), ids, "p1", 20, NOW, half);
}

function room(party: PartyState, overrides: Partial<RoomSnap> = {}): RoomSnap {
  return {
    code: "ABCDE",
    mode: "party",
    isPublic: true,
    dailyDay: null,
    party,
    phase: "question",
    qIndex: 0,
    phaseStartedAt: NOW,
    questionCount: questions.length,
    secondsPerQuestion: 20,
    decks: [{ name: "Astronomy", slides: 12 }],
    generator: "offline",
    nextCode: null,
    finishedAt: null,
    now: NOW,
    question: questions[0],
    ...overrides,
  };
}

function answer(playerId: string, qIndex: number, correct: boolean, overrides: Partial<AnswerSnap> = {}): AnswerSnap {
  return {
    playerId,
    qIndex,
    choice: null,
    text: correct ? "Mars" : "Venus",
    correct,
    points: correct ? 1 : 0,
    elapsedMs: 2000,
    attempts: 1,
    final: correct,
    ...overrides,
  };
}

describe("the lantern", () => {
  it("burns for about the time the room chose, never the same twice", () => {
    expect(fuseMs(20, () => 0)).toBe(14_000);
    expect(fuseMs(20, half)).toBe(20_000);
    expect(fuseMs(20, () => 0.999)).toBeLessThanOrEqual(26_000);
  });

  it("starts with every diver afloat and one of them holding it", () => {
    const party = started(3);
    expect(party.lives).toEqual({ p1: 3, p2: 3, p3: 3 });
    expect(party.holderId).toBe("p1");
    expect(party.fuseEndsAt).toBe(NOW + 20_000);
    expect(party.turns).toEqual(["p1"]);
  });

  it("moves on to the next diver afloat on a right answer", () => {
    const passed = passLantern(started(), NOW + 3000);
    expect(passed.holderId).toBe("p2");
    expect(passed.turns).toEqual(["p1", "p2"]);
    // Plenty of fuse left: it keeps burning as it was.
    expect(passed.fuseEndsAt).toBe(NOW + 20_000);
  });

  it("gives its new holder time to read the question", () => {
    const late = NOW + 19_500;
    const saved = passLantern(started(), late);
    expect(saved.fuseEndsAt).toBe(late + PARTY_MIN_FUSE_MS);
    expect(saved.rescues).toBe(1);
  });

  it("is saved for less time each pass, so it always goes out in the end", () => {
    let party = started();
    let now = NOW + 19_500;
    const graces: number[] = [];
    for (let pass = 0; pass < 8; pass++) {
      party = passLantern(party, now);
      graces.push(party.fuseEndsAt! - now);
      now = party.fuseEndsAt! - 100;
    }
    expect(graces[0]).toBe(PARTY_MIN_FUSE_MS);
    expect(graces[1]).toBe(PARTY_MIN_FUSE_MS - PARTY_FUSE_STEP_MS);
    expect(graces[7]).toBe(PARTY_FLOOR_FUSE_MS);
    expect(relight(popLantern(party), 20, now, half)?.rescues).toBe(0);
  });

  it("skips divers who are out, and goes round the room", () => {
    const party = { ...started(), lives: { p1: 1, p2: 0, p3: 2 } };
    expect(nextHolder(party, "p1")).toBe("p3");
    expect(nextHolder(party, "p3")).toBe("p1");
    expect(nextHolder({ ...party, lives: { p1: 0, p2: 0, p3: 0 } }, "p1")).toBeNull();
  });

  it("loses fuse on a wrong pick or a swapped question, and stays where it is", () => {
    const burnt = burnFuse(started());
    expect(burnt.holderId).toBe("p1");
    expect(burnt.fuseEndsAt).toBe(NOW + 20_000 - PARTY_BURN_MS);
    expect(burnt.turns).toEqual(["p1", "p1"]);
  });

  it("costs its holder a life when it goes out", () => {
    const popped = popLantern(started());
    expect(popped.lives.p1).toBe(1);
    expect(popped.out).toEqual([]);
    expect(popped.popped).toBe("p1");
    expect(popped.fuseEndsAt).toBeNull();
  });

  it("sinks a diver who had one life left", () => {
    const popped = popLantern(started(1));
    expect(popped.lives.p1).toBe(0);
    expect(popped.out).toEqual(["p1"]);
    expect(afloat(popped)).toEqual(["p2", "p3"]);
  });

  it("is lit again for the diver after the one it went out on", () => {
    const next = relight(popLantern(started()), 20, NOW + 30_000, half);
    expect(next?.holderId).toBe("p2");
    expect(next?.popped).toBeNull();
    expect(next?.fuseEndsAt).toBe(NOW + 50_000);
    expect(next?.turns).toEqual(["p1", "p2"]);
  });

  it("is not lit again once a single diver is left", () => {
    const party = popLantern({ ...started(1), lives: { p1: 1, p2: 0, p3: 1 }, out: ["p2"] });
    expect(relight(party, 20, NOW, half)).toBeNull();
  });

  it("ranks the last diver afloat first, then the others, last out first", () => {
    const party = { ...started(1), lives: { p1: 0, p2: 1, p3: 0 }, out: ["p3", "p1"] };
    expect(partyRanking(party, ids)).toEqual(["p2", "p1", "p3"]);
  });
});

describe("a party's phases", () => {
  it("lights the lantern when the countdown ends, in the hands of someone present", () => {
    const counting = room(newParty(2), { phase: "countdown", qIndex: -1, question: null });
    expect(nextTransition({ ...counting, now: NOW + COUNTDOWN_MS - 1 }, players, [])).toBeNull();
    const away = players.map((p) => (p.id === "p2" ? p : { ...p, connected: false }));
    const step = nextTransition({ ...counting, now: NOW + COUNTDOWN_MS }, away, [], half);
    expect(step?.phase).toBe("question");
    expect(step?.qIndex).toBe(0);
    expect(step?.party?.holderId).toBe("p2");
    expect(step?.party?.order).toEqual(ids);
  });

  it("waits while the fuse burns, whatever the room's clock says", () => {
    expect(nextTransition(room(started(), { now: NOW + 19_999 }), players, [])).toBeNull();
  });

  it("pops the lantern when the fuse is out", () => {
    const step = nextTransition(room(started(), { now: NOW + 20_000 }), players, []);
    expect(step?.phase).toBe("reveal");
    expect(step?.qIndex).toBe(0);
    expect(step?.party?.lives.p1).toBe(1);
  });

  it("pops it at once on a holder who left the room", () => {
    const away = players.map((p) => (p.id === "p1" ? { ...p, connected: false } : p));
    expect(nextTransition(room(started(), { now: NOW + 1000 }), away, [])?.phase).toBe("reveal");
  });

  it("moves to a new question after a pop, or ends the party", () => {
    const popped = popLantern(started());
    const looking = room(popped, { phase: "reveal" });
    expect(nextTransition({ ...looking, now: NOW + POP_MS - 1 }, players, [])).toBeNull();
    const next = nextTransition({ ...looking, now: NOW + POP_MS }, players, [], half);
    expect(next).toMatchObject({ phase: "question", qIndex: 1 });
    expect(next?.party?.holderId).toBe("p2");

    const last = popLantern({ ...started(1), lives: { p1: 1, p2: 1, p3: 0 }, out: ["p3"] });
    expect(nextTransition(room(last, { phase: "reveal", now: NOW + POP_MS }), players, [])).toEqual({
      phase: "finished",
      qIndex: 0,
    });
  });
});

describe("what a party shows", () => {
  it("never sends the fuse, only that the lantern is about to go out", () => {
    const calm = buildPublicState(room(started(), { now: NOW + 1000 }), players, [], "p2");
    expect(JSON.stringify(calm)).not.toContain("fuse");
    expect(calm.phaseEndsAt).toBeNull();
    expect(calm.party).toMatchObject({ holderId: "p1", hot: false, alive: 3, lives: 2 });

    const hot = buildPublicState(room(started(), { now: NOW + 20_000 - PARTY_HOT_MS }), players, [], "p2");
    expect(hot.party?.hot).toBe(true);
  });

  it("keeps everyone in their seat, with their lives", () => {
    const party = { ...started(), lives: { p1: 2, p2: 0, p3: 1 }, out: ["p2"], draft: "mar" };
    const state = buildPublicState(room(party), players, [answer("p3", 0, true, { qIndex: -1 })], "p1");
    expect(state.players.map((p) => p.id)).toEqual(ids);
    expect(state.players.map((p) => p.lives)).toEqual([2, 0, 1]);
    expect(state.players.map((p) => p.out)).toEqual([false, true, false]);
    expect(state.party?.draft).toBe("mar");
    expect(state.party?.alive).toBe(2);
  });

  it("hands the holder a hint after a miss, and nobody else", () => {
    const miss = [answer("p1", 0, false)];
    expect(buildPublicState(room(started()), players, miss, "p1").you?.hint).toBe("M•••");
    expect(buildPublicState(room(started()), players, miss, "p2").you?.hint).toBeNull();
  });

  it("shows who the lantern went out on, and the answer", () => {
    const state = buildPublicState(room(popLantern(started(1)), { phase: "reveal" }), players, [], "p2");
    expect(state.party?.popped).toEqual({ id: "p1", out: true });
    expect(state.reveal?.answerText).toBe("Mars");
    expect(state.phaseEndsAt).toBe(NOW + POP_MS);
  });

  it("names the winner once the party is over", () => {
    const party = { ...started(1), lives: { p1: 0, p2: 1, p3: 0 }, out: ["p3", "p1"], popped: "p1" };
    const state = buildPublicState(room(party, { phase: "finished" }), players, [], "p1");
    expect(state.party?.winnerId).toBe("p2");
    expect(state.party?.ranking).toEqual(["p2", "p1", "p3"]);
  });

  it("shows the chat to seated divers only", () => {
    const chat = [{ id: 1, kind: "chat" as const, playerId: "p1", name: "Lina", text: "ready?", at: NOW }];
    expect(buildPublicState(room(started()), players, [], "p1", chat).chat).toHaveLength(1);
    expect(buildPublicState(room(started()), players, [], null, chat).chat).toEqual([]);
  });
});

describe("a party's revision sheet", () => {
  it("lists every question the lantern stopped on, and who it was put to", () => {
    const party: PartyState = {
      ...started(1),
      lives: { p1: 1, p2: 0, p3: 0 },
      out: ["p3", "p2"],
      turns: ["p1", "p2", "p3", "p1", "p2"],
      popped: "p2",
    };
    const answers = [
      answer("p1", 0, true),
      answer("p2", 1, true, { choice: 1, text: null }),
      answer("p1", 3, true, { choice: 1, text: null }),
      answer("p2", 4, false),
    ];
    const finished = room(party, { phase: "finished", qIndex: 4, finishedAt: NOW });
    const mine = buildReview(finished, questions, players, answers, "p2");
    expect(mine?.mode).toBe("party");
    expect(mine?.items).toHaveLength(5);
    expect(mine?.items.map((item) => item.askedTo)).toEqual(["Lina", null, "Noor", "Lina", null]);
    expect(mine?.items.map((item) => item.correct)).toEqual([true, true, false, true, false]);
    // The pool is shorter than the party: its questions come round again.
    expect(mine?.items[2].prompt).toBe(questions[0].prompt);
    expect(mine?.rank).toBe(2);
    expect(mine?.correctCount).toBe(1);
    expect(mine?.winner?.name).toBe("Lina");
  });
});
