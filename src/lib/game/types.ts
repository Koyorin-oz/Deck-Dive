/** `open` is answered by typing; `mcq` and `tf` by picking an option. */
export type QuestionType = "open" | "mcq" | "tf";

export interface QuestionSource {
  deck: string;
  slide: number | null;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  /** Empty for an open question. */
  options: string[];
  /** Index of the right option, or -1 for an open question. */
  answer: number;
  /**
   * Open questions only: every answer to accept. The first is the one shown
   * as the correction; the rest are synonyms, short forms and translations.
   */
  accept: string[];
  /** Daily Dive only: the rarity tier of each entry of `accept`, which sets its points. */
  tiers?: number[];
  explanation: string;
  source: QuestionSource | null;
}

/** Text pulled out of one slide, in reading order. */
export interface SlideText {
  index: number;
  title: string;
  lines: string[];
  notes: string;
}

export interface DeckText {
  name: string;
  slides: SlideText[];
}

export interface DeckInfo {
  name: string;
  /** Slide count, or 0 for a built-in starter pack. */
  slides: number;
}

export type Generator = "ai" | "offline" | "mixed" | "sample";

export type Phase = "lobby" | "countdown" | "question" | "reveal" | "finished";

export type AvatarId =
  | "jelly"
  | "crab"
  | "octo"
  | "fish"
  | "turtle"
  | "star"
  | "angler"
  | "squid";

/** `classic`: everyone answers every question. `party`: one lantern, passed around, last diver afloat wins. */
export type GameMode = "classic" | "party";

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  connected: boolean;
  /** Classic: points. Party: right answers. */
  score: number;
  depth: number;
  /** Party only: lives left. Null in a classic dive. */
  lives: number | null;
  /** Party only: out of lives. */
  out: boolean;
  /** Has locked an answer for the question on screen. */
  answered: boolean;
  /** Outcome of the question on screen, only once it is revealed. */
  last: { correct: boolean; points: number } | null;
}

export interface PublicQuestion {
  index: number;
  type: QuestionType;
  prompt: string;
  options: string[];
}

export interface PublicReveal {
  answer: number;
  /** Open questions: the expected answer, as it should be written. */
  answerText: string | null;
  explanation: string;
  source: QuestionSource | null;
  /** How many players picked each option. */
  counts: number[];
  /** How many players got it right. */
  right: number;
  /** Open questions: a few of the wrong answers the room typed. */
  misses: string[];
}

/** What the player has done on the question on screen. */
export interface PublicYou {
  id: string;
  isHost: boolean;
  choice: number | null;
  /** Open questions: the last answer typed. */
  text: string | null;
  attempts: number;
  /** No further answer is accepted for this question. */
  locked: boolean;
  /** Open questions, once locked: whether the answer was right. Null otherwise. */
  correct: boolean | null;
  /** Open questions, after a miss: the shape of the answer, such as "ré••••••••". */
  hint: string | null;
}

export type Verdict = "correct" | "close" | "wrong";

/** What everyone may know about a party in progress. The fuse itself stays on the server. */
export interface PublicParty {
  /** Lives each diver starts with. */
  lives: number;
  /** Who holds the lantern: the only diver who may answer. */
  holderId: string | null;
  /** The lantern is about to go out. */
  hot: boolean;
  /** What the holder is typing, for the room to read. */
  draft: string;
  alive: number;
  /** During the reveal: who the lantern went out on. */
  popped: { id: string; out: boolean } | null;
  winnerId: string | null;
  /** Once the party is over: every diver, the winner first. */
  ranking: string[];
}

export interface ChatMessage {
  id: number;
  /** `chat`: a diver's line. `open` and `join`: lines the room writes itself. */
  kind: "chat" | "open" | "join";
  playerId: string | null;
  name: string;
  text: string;
  at: number;
}

/** A room anyone may join from the list of public rooms. */
export interface PublicRoom {
  code: string;
  mode: GameMode;
  host: { name: string; avatar: AvatarId };
  players: number;
  max: number;
  decks: string[];
}

/** What a Daily Dive room adds to its state. */
export interface PublicDaily {
  day: number;
  /** When the next Daily Dive opens. */
  nextAt: number;
  /** Once the dive is over: your points on each question, in order. Empty before. */
  rounds: number[];
  /** Once the dive is over: the share of today's other divers you went deeper than, 0 to 100. Null while you are the first. */
  better: number | null;
  /** Divers who finished today's dive, you included. */
  divers: number;
}

export interface PublicState {
  now: number;
  code: string;
  mode: GameMode;
  daily: PublicDaily | null;
  /** Listed among the public rooms while it waits for divers. */
  isPublic: boolean;
  phase: Phase;
  phaseStartedAt: number | null;
  phaseEndsAt: number | null;
  qIndex: number;
  questionCount: number;
  secondsPerQuestion: number;
  decks: DeckInfo[];
  generator: Generator;
  players: PublicPlayer[];
  you: PublicYou | null;
  question: PublicQuestion | null;
  reveal: PublicReveal | null;
  party: PublicParty | null;
  /** The last lines of the room's chat. Empty for someone without a seat. */
  chat: ChatMessage[];
  nextCode: string | null;
}

export interface ReviewItem {
  index: number;
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: number;
  accept: string[];
  explanation: string;
  source: QuestionSource | null;
  /** The player's pick, or null when the timer ran out. */
  choice: number | null;
  /** Open questions: what the player typed last, or null. */
  text: string | null;
  /** Your own wrong answers to it, oldest first: every typed miss, or the wrong option picked. Empty on someone else's question. */
  misses: string[];
  correct: boolean;
  points: number;
  elapsedMs: number | null;
  /** Share of the room that got it right, 0 to 1. */
  successRate: number;
  counts: number[];
  /** Party only: the diver who held the lantern on this question, when it was not you. */
  askedTo: string | null;
}

export interface ReviewPayload {
  code: string;
  mode: GameMode;
  decks: DeckInfo[];
  generator: Generator;
  questionCount: number;
  secondsPerQuestion: number;
  finishedAt: number | null;
  player: { id: string; name: string; avatar: AvatarId; isHost: boolean };
  rank: number;
  playerCount: number;
  score: number;
  depth: number;
  correctCount: number;
  winner: { name: string; avatar: AvatarId; score: number; depth: number } | null;
  items: ReviewItem[];
}

/** Why one wrong answer was wrong. */
export interface Explanation {
  attempt: string;
  text: string;
  /** The model thinks the answer may be right after all. The score stays as it was. */
  mightBeRight: boolean;
  /** `ai`: written by the model, possibly from the cache. `fallback`: built from the answer key. */
  source: "ai" | "fallback";
}

export interface RoomCredentials {
  code: string;
  playerId: string;
  token: string;
}
