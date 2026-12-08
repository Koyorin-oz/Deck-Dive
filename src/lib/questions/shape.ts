import { normalizeAnswer } from "@/lib/game/match";
import type { Question, QuestionSource, QuestionType } from "@/lib/game/types";

export const MAX_PROMPT_CHARS = 420;
export const MAX_OPTION_CHARS = 180;
export const MAX_EXPLANATION_CHARS = 600;
/** A typed answer is a term, a name or a number, not a sentence. */
export const MAX_TYPED_CHARS = 48;
export const MAX_TYPED_WORDS = 5;
export const MAX_ACCEPTED = 12;

export interface RawQuestion {
  type?: unknown;
  prompt: unknown;
  /** Picked questions: 2 or 4 options and the index of the right one. */
  options?: unknown;
  answer?: unknown;
  /** Typed questions: the expected answer first, then every other form to accept. */
  answers?: unknown;
  explanation?: unknown;
  source?: QuestionSource | null;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const clean = String(value).replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function newQuestionId(random: () => number = Math.random): string {
  return `q${Math.floor(random() * 0xffffffff).toString(16).padStart(8, "0")}`;
}

function shapeSource(source: RawQuestion["source"]): QuestionSource | null {
  if (!source) return null;
  return {
    deck: text(source.deck, 80),
    slide:
      typeof source.slide === "number" && Number.isInteger(source.slide) && source.slide > 0 ? source.slide : null,
  };
}

/** The answers a typed question accepts, or null when it cannot be fairly typed. */
function shapeAccepted(raw: unknown, prompt: string): string[] | null {
  if (!Array.isArray(raw)) return null;
  const accept: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    // Models annotate answers: "ReLU (Rectified Linear Unit)", "overfitting (in English)". Nobody types the note.
    const answer = text(item, 200).replace(/([\p{L}\p{N}])\s+\([^()]*\)$/u, "$1");
    const key = normalizeAnswer(answer);
    if (key === "" || seen.has(key)) continue;
    // A formula cannot be typed the same way twice. "O(n + m)" is a notation, "VP / (VP + FN)" a formula.
    const outside = answer.replace(/\([^()]*\)/g, "");
    const formula = accept.length === 0 && (answer.includes("=") || (outside !== answer && /[+*/×÷]/.test(outside)));
    const typable = !formula && answer.length <= MAX_TYPED_CHARS && answer.split(" ").length <= MAX_TYPED_WORDS;
    // The first answer is the correction: if it is a sentence, this is not a typed question.
    if (!typable) {
      if (accept.length === 0) return null;
      continue;
    }
    seen.add(key);
    accept.push(answer);
    if (accept.length >= MAX_ACCEPTED) break;
  }
  if (accept.length === 0) return null;
  // A prompt that spells out the answer is not a question.
  const spelled = normalizeAnswer(prompt);
  if (accept.some((answer) => normalizeAnswer(answer).length >= 4 && spelled.includes(normalizeAnswer(answer)))) {
    return null;
  }
  return accept;
}

/**
 * Turns generator output, which may be malformed, into a playable question,
 * or null when it cannot be one. Nothing unchecked reaches a room.
 */
export function shapeQuestion(raw: RawQuestion, random: () => number = Math.random): Question | null {
  const prompt = text(raw.prompt, MAX_PROMPT_CHARS);
  if (prompt.length < 8) return null;
  const base = {
    id: newQuestionId(random),
    prompt,
    explanation: text(raw.explanation, MAX_EXPLANATION_CHARS),
    source: shapeSource(raw.source),
  };

  const options = Array.isArray(raw.options) ? raw.options.map((o) => text(o, MAX_OPTION_CHARS)) : [];
  if (raw.type === "open" || options.length === 0) {
    const accept = shapeAccepted(raw.answers, prompt);
    return accept ? { ...base, type: "open", options: [], answer: -1, accept } : null;
  }

  if (options.some((o) => o === "")) return null;
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return null;

  const type: QuestionType = options.length === 2 ? "tf" : "mcq";
  if (options.length !== 2 && options.length !== 4) return null;

  const answer = typeof raw.answer === "number" ? raw.answer : Number.NaN;
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;

  return { ...base, type, options, answer, accept: [] };
}

/** Moves the right answer to a random position: generators favour the first slot. */
export function shuffleOptions(question: Question, random: () => number = Math.random): Question {
  if (question.type !== "mcq") return question;
  const order = question.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...question,
    options: order.map((i) => question.options[i]),
    answer: order.indexOf(question.answer),
  };
}

function fingerprint(prompt: string): string {
  return prompt.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function dedupeQuestions(questions: Question[]): Question[] {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const key = fingerprint(q.prompt);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
