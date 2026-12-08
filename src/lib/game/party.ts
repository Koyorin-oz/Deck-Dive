import { PARTY_BURN_MS, PARTY_FLOOR_FUSE_MS, PARTY_FUSE_STEP_MS, PARTY_MIN_FUSE_MS } from "./constants";

/**
 * Lantern Party. One lantern goes round the room: its holder is the only
 * diver who may answer, and a right answer passes it on. The lantern burns
 * on a fuse nobody sees. When it goes out, its holder loses a life, and the
 * last diver with a life left wins.
 *
 * Everything here is pure: the store swaps one state for the next together
 * with the room's phase, so two requests can never both move the lantern.
 */
export interface PartyState {
  startLives: number;
  /** Divers in turn order. Empty until the party starts. */
  order: string[];
  lives: Record<string, number>;
  holderId: string | null;
  /** When the lantern goes out, on the database clock. Never sent to a client. */
  fuseEndsAt: number | null;
  /** Times this lantern was saved by a pass when its fuse was nearly out. */
  rescues: number;
  /** What the holder is typing. */
  draft: string;
  /** Who held the lantern on each question, by question index. */
  turns: string[];
  /** Divers out of lives, first out first. */
  out: string[];
  /** Who the lantern last went out on, while the room looks at it. */
  popped: string | null;
}

export function newParty(startLives: number): PartyState {
  return {
    startLives,
    order: [],
    lives: {},
    holderId: null,
    fuseEndsAt: null,
    rescues: 0,
    draft: "",
    turns: [],
    out: [],
    popped: null,
  };
}

/** A fresh fuse: around the room's time per question, shorter or longer by a third. */
export function fuseMs(secondsPerQuestion: number, random: () => number): number {
  return Math.round(secondsPerQuestion * 1000 * (0.7 + random() * 0.6));
}

export function afloat(party: PartyState): string[] {
  return party.order.filter((id) => (party.lives[id] ?? 0) > 0);
}

/** The next diver afloat after `fromId`, going round the room. Null when nobody is. */
export function nextHolder(party: PartyState, fromId: string | null): string | null {
  const count = party.order.length;
  const start = fromId === null ? -1 : party.order.indexOf(fromId);
  for (let step = 1; step <= count; step++) {
    const id = party.order[(start + step + count) % count];
    if ((party.lives[id] ?? 0) > 0) return id;
  }
  return null;
}

/** Seats everyone, hands out the lives and lights the lantern in someone's hands. */
export function beginParty(
  party: PartyState,
  playerIds: string[],
  holderId: string | null,
  secondsPerQuestion: number,
  now: number,
  random: () => number,
): PartyState {
  return {
    ...party,
    order: playerIds,
    lives: Object.fromEntries(playerIds.map((id) => [id, party.startLives])),
    holderId,
    fuseEndsAt: now + fuseMs(secondsPerQuestion, random),
    rescues: 0,
    draft: "",
    turns: holderId ? [holderId] : [],
    out: [],
    popped: null,
  };
}

/**
 * A right answer: the lantern moves on. With little fuse left it is saved, so
 * its new holder can at least read the question, but for less time each save.
 */
export function passLantern(party: PartyState, now: number): PartyState {
  const holderId = nextHolder(party, party.holderId);
  const rescues = party.rescues ?? 0;
  const grace = Math.max(PARTY_FLOOR_FUSE_MS, PARTY_MIN_FUSE_MS - rescues * PARTY_FUSE_STEP_MS);
  const saved = (party.fuseEndsAt ?? 0) < now + grace;
  return {
    ...party,
    holderId,
    fuseEndsAt: saved ? now + grace : party.fuseEndsAt,
    rescues: saved ? rescues + 1 : rescues,
    draft: "",
    turns: holderId ? [...party.turns, holderId] : party.turns,
  };
}

/** A wrong pick or a swapped question: the holder keeps the lantern, gets a new question and loses fuse. */
export function burnFuse(party: PartyState): PartyState {
  return {
    ...party,
    fuseEndsAt: party.fuseEndsAt === null ? null : party.fuseEndsAt - PARTY_BURN_MS,
    draft: "",
    turns: party.holderId ? [...party.turns, party.holderId] : party.turns,
  };
}

/** The lantern goes out: its holder loses a life, and is out of the party at zero. */
export function popLantern(party: PartyState): PartyState {
  const id = party.holderId;
  if (id === null) return party;
  const left = Math.max(0, (party.lives[id] ?? 0) - 1);
  return {
    ...party,
    lives: { ...party.lives, [id]: left },
    out: left === 0 && !party.out.includes(id) ? [...party.out, id] : party.out,
    popped: id,
    fuseEndsAt: null,
    draft: "",
  };
}

/** After a pop: a new lantern for the next diver afloat, or null when the party is over. */
export function relight(
  party: PartyState,
  secondsPerQuestion: number,
  now: number,
  random: () => number,
): PartyState | null {
  if (afloat(party).length <= 1) return null;
  const holderId = nextHolder(party, party.popped ?? party.holderId);
  if (holderId === null) return null;
  return {
    ...party,
    holderId,
    fuseEndsAt: now + fuseMs(secondsPerQuestion, random),
    rescues: 0,
    draft: "",
    popped: null,
    turns: [...party.turns, holderId],
  };
}

/** Final order: whoever is still afloat, then the others, last out first. */
export function partyRanking(party: PartyState, playerIds: string[]): string[] {
  const alive = afloat(party).sort((a, b) => (party.lives[b] ?? 0) - (party.lives[a] ?? 0));
  const sunk = [...party.out].reverse();
  const ranked = [...alive, ...sunk];
  return [...ranked, ...playerIds.filter((id) => !ranked.includes(id))];
}
