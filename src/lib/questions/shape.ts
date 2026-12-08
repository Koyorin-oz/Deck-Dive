import type { Question, QuestionSource, QuestionType } from "@/lib/game/types";

export const MAX_PROMPT_CHARS = 420;
export const MAX_OPTION_CHARS = 180;
export const MAX_EXPLANATION_CHARS = 600;

export interface RawQuestion {
  type?: unknown;
  prompt: unknown;
  options: unknown;
  answer: unknown;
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

/**
 * Turns generator output, which may be malformed, into a playable question,
 * or null when it cannot be one. Nothing unchecked reaches a room.
 */
export function shapeQuestion(raw: RawQuestion, random: () => number = Math.random): Question | null {
  const prompt = text(raw.prompt, MAX_PROMPT_CHARS);
  if (prompt.length < 8 || !Array.isArray(raw.options)) return null;

  const options = raw.options.map((o) => text(o, MAX_OPTION_CHARS));
  if (options.some((o) => o === "")) return null;
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return null;

  const type: QuestionType = options.length === 2 ? "tf" : "mcq";
  if (options.length !== 2 && options.length !== 4) return null;

  const answer = typeof raw.answer === "number" ? raw.answer : Number.NaN;
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;

  return {
    id: newQuestionId(random),
    type,
    prompt,
    options,
    answer,
    explanation: text(raw.explanation, MAX_EXPLANATION_CHARS),
    source: raw.source
      ? {
          deck: text(raw.source.deck, 80),
          slide:
            typeof raw.source.slide === "number" && Number.isInteger(raw.source.slide) && raw.source.slide > 0
              ? raw.source.slide
              : null,
        }
      : null,
  };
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
