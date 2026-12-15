import { MAX_ANSWER_CHARS } from "./constants";
import { judge, normalizeAnswer } from "./match";
import type { GameMode, Generator, Phase, Question } from "./types";

export type ExplainLang = "fr" | "en";

/**
 * Only the questions DeckDive wrote itself are explained: the Daily Dive and
 * the starter packs (and their rematches). Questions drawn from someone's
 * PowerPoint are not.
 */
export function explanationsOffered(generator: Generator): boolean {
  return generator === "sample";
}

/**
 * Whether the answer key of question `index` may be used to explain a miss:
 * at its reveal or after, never while it can still be answered. A classic
 * dive reveals every question before the next one. A party moves on without
 * a reveal after a wrong pick and deals its questions again in a loop, so
 * there it waits for the reveal of that very question, or the end.
 */
export function explanationOpen(room: { mode: GameMode; phase: Phase; qIndex: number }, index: number): boolean {
  if (!Number.isInteger(index) || index < 0) return false;
  if (room.phase === "finished") return true;
  if (room.phase === "reveal" && room.qIndex === index) return true;
  return room.mode !== "party" && (room.phase === "question" || room.phase === "reveal") && index < room.qIndex;
}

/** A player's answer as typed or picked: one line, nothing invisible, no tag brackets, within the answer limit. */
export function cleanAttempt(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, " ")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ANSWER_CHARS);
}

/** A player's wrong answers to a question, oldest first: the typed misses, or the wrong option picked. */
export function wrongAttempts(
  question: Pick<Question, "type" | "options" | "answer">,
  answer: { choice: number | null; misses?: readonly string[] } | undefined,
): string[] {
  if (!answer) return [];
  if (question.type !== "open") {
    const { choice } = answer;
    const option = choice !== null && choice !== question.answer ? question.options[choice] : undefined;
    return option ? [option] : [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of answer.misses ?? []) {
    const attempt = cleanAttempt(raw);
    const key = attempt.toLowerCase();
    if (attempt === "" || seen.has(key)) continue;
    seen.add(key);
    out.push(attempt);
  }
  return out;
}

function quote(lang: ExplainLang, text: string): string {
  return lang === "fr" ? `« ${text} »` : `“${text}”`;
}

/** A few of the expected answers, the way a correction lists them. */
function expectedList(question: Question): string {
  // A Daily Dive question accepts a hundred answers, the gem first: the common ones say more.
  if (question.tiers && question.explanation !== "") return `${question.explanation}, …`;
  const seen = new Set<string>();
  const forms: string[] = [];
  for (const form of question.accept ?? []) {
    const key = normalizeAnswer(form);
    if (seen.has(key)) continue;
    seen.add(key);
    forms.push(form);
  }
  return [...forms.slice(0, 3), ...(forms.length > 3 ? ["…"] : [])].join(", ");
}

function withCorrection(text: string, question: Question): string {
  return question.tiers || question.explanation === "" ? text : `${text} ${question.explanation}`;
}

/** Why an answer was wrong, from the answer key alone: what is said when no model can be asked. */
export function fallbackExplanation(question: Question, attempt: string, lang: ExplainLang): string {
  const fr = lang === "fr";
  if (question.type !== "open") {
    const right = question.options[question.answer] ?? "";
    return withCorrection(
      fr
        ? `Tu as choisi ${quote(lang, attempt)} ; la bonne réponse était ${quote(lang, right)}.`
        : `You picked ${quote(lang, attempt)}; the right answer was ${quote(lang, right)}.`,
      question,
    );
  }
  const { verdict, matched } = judge(attempt, question.accept ?? []);
  if (verdict === "close" && matched !== null) {
    return fr
      ? `Presque : vérifie l'orthographe ; on attendait ${quote(lang, matched)}.`
      : `Almost: check the spelling; the expected answer was ${quote(lang, matched)}.`;
  }
  const list = expectedList(question);
  return withCorrection(
    fr
      ? `${quote(lang, attempt)} ne fait pas partie des réponses attendues${list ? ` (${list})` : ""}.`
      : `${quote(lang, attempt)} is not one of the expected answers${list ? ` (${list})` : ""}.`,
    question,
  );
}
