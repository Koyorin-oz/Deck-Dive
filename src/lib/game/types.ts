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

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  connected: boolean;
  score: number;
  depth: number;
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

export interface PublicState {
  now: number;
  code: string;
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
  correct: boolean;
  points: number;
  elapsedMs: number | null;
  /** Share of the room that got it right, 0 to 1. */
  successRate: number;
  counts: number[];
}

export interface ReviewPayload {
  code: string;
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

export interface RoomCredentials {
  code: string;
  playerId: string;
  token: string;
}
