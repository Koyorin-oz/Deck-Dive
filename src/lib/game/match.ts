import type { Verdict } from "./types";

/**
 * Judges a typed answer the way a fair teacher would: case, accents,
 * punctuation, articles and small typos do not matter; a different number,
 * a different acronym or the opposite word does.
 */

const LEADING = new Set(["le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "the", "a", "an"]);
const LINKING = new Set(["le", "la", "les", "l", "de", "du", "des", "d", "the", "of"]);

/** Prefixes that turn a word into another one: "supervised" is not a typo of "unsupervised". */
const PREFIXES = [
  "un", "non", "in", "im", "ir", "il", "dis", "de", "des", "anti", "a", "sur", "sous", "over", "under",
  "hyper", "hypo", "pre", "post", "sub", "super", "inter", "intra", "multi", "mono", "bi", "tri", "semi",
  "micro", "macro",
];

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20,
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20,
};

const NEGATIONS = new Set(["non", "not", "no", "pas", "sans", "without", "jamais", "never", "anti"]);

function tokens(raw: string): string[] {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}+#%]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** The form answers are compared in: no case, accents, punctuation, articles or spaces. */
export function normalizeAnswer(raw: string): string {
  const all = tokens(raw);
  let kept = all.filter((token, index) => !(index === 0 ? LEADING.has(token) : LINKING.has(token)));
  while (kept.length > 1 && LEADING.has(kept[0])) kept = kept.slice(1);
  return (kept.length > 0 ? kept : all).join("");
}

interface Quantity {
  value: number;
  unit: string;
}

/** Reads "10 935", "10,935 m", "3,14", "32 bits" or "trois" as a number with an optional unit. */
function quantity(raw: string): Quantity | null {
  const text = raw.trim().toLowerCase().replace(/[\u00a0\u202f]/g, " ");
  const word = NUMBER_WORDS[normalizeAnswer(text)];
  if (word !== undefined && tokens(text).length === 1) return { value: word, unit: "" };

  const grouped = /^([+-]?\d{1,3}(?:[ ,.]\d{3})+)(?![\d.,])\s*(.*)$/.exec(text);
  if (grouped) return { value: Number(grouped[1].replace(/[ ,.]/g, "")), unit: normalizeAnswer(grouped[2]) };
  const plain = /^([+-]?\d+(?:[.,]\d+)?)\s*(.*)$/.exec(text);
  if (!plain) return null;
  const unit = plain[2];
  // "3 layers of 4" or "2025-01-01" are not a number with a unit.
  if (/\d/.test(unit)) return null;
  return { value: Number(plain[1].replace(",", ".")), unit: normalizeAnswer(unit) };
}

/** Edit distance where swapping two neighbouring letters counts as one typo. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous2: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, previous2[j - 2] + 1);
      }
      row.push(value);
      best = Math.min(best, value);
    }
    if (best > max) return max + 1;
    previous2 = previous;
    previous = row;
  }
  return previous[b.length];
}

function typosAllowed(expected: string, compact: string): number {
  // An acronym is its letters: "UDP" for "TCP" is not a typo.
  if (/^[A-Z0-9+#]{2,5}$/.test(expected.trim())) return 0;
  // Four letters or fewer are too few to tell a typo from another word ("pile" / "file").
  if (compact.length <= 4) return 0;
  if (compact.length <= 7) return 1;
  if (compact.length <= 13) return 2;
  return 3;
}

function digits(text: string): string {
  return (text.match(/\d+/g) ?? []).join(",");
}

/** Every way to read a word as prefix + stem, the empty prefix included. */
function stems(word: string): [string, string][] {
  const out: [string, string][] = [["", word]];
  for (const prefix of PREFIXES) {
    if (word.startsWith(prefix) && word.length - prefix.length >= 3) out.push([prefix, word.slice(prefix.length)]);
  }
  return out;
}

/** Whether two prefixes are different words rather than a typo of each other ("in" / "im"). */
function distinct(a: string, b: string): boolean {
  if ((a === "micro" && b === "macro") || (a === "macro" && b === "micro")) return true;
  return distance(a, b, 1) > 1;
}

/** Same stem, different prefix: "overfitting" and "underfitting", "symmetric" and "asymmetric". */
function oppositeByPrefix(a: string, b: string): boolean {
  const right = stems(b);
  return stems(a).some(([prefixA, stemA]) =>
    right.some(([prefixB, stemB]) => {
      if (prefixA === prefixB) return false;
      // Against a bare word, the stem must match exactly: a dropped letter can
      // look like a missing prefix ("dscent" for "descent").
      if (prefixA === "" || prefixB === "") return stemA === stemB;
      return distinct(prefixA, prefixB) && distance(stemA, stemB, 1) <= 1;
    }),
  );
}

function negated(words: string[]): boolean {
  return words.some((word) => NEGATIONS.has(word) || (word.length > 5 && word.startsWith("non")));
}

/** A typo never turns an answer into its contrary: "non supervisé" is not "supervisé". */
function contradicts(input: string, expected: string): boolean {
  const a = tokens(input);
  const b = tokens(expected);
  if (negated(a) !== negated(b)) return true;
  const onlyA = a.filter((word) => !b.includes(word));
  const onlyB = b.filter((word) => !a.includes(word));
  return onlyA.some((left) => onlyB.some((right) => oppositeByPrefix(left, right)));
}

function compare(input: string, expected: string): Verdict {
  const want = quantity(expected);
  if (want) {
    const got = quantity(input);
    if (!got || got.value !== want.value) return "wrong";
    // A unit is optional, but a wrong one is wrong: "32 bytes" is not "32 bits".
    if (got.unit === "" || want.unit === "") return "correct";
    return distance(got.unit, want.unit, 1) <= 1 || got.unit.startsWith(want.unit) || want.unit.startsWith(got.unit)
      ? "correct"
      : "close";
  }

  const a = normalizeAnswer(input);
  const b = normalizeAnswer(expected);
  if (a === "" || b === "") return "wrong";
  if (a === b) return "correct";
  if (digits(a) !== digits(b)) return "wrong";
  if (oppositeByPrefix(a, b) || contradicts(input, expected)) return "wrong";

  const allowed = typosAllowed(expected, b);
  const near = Math.min(allowed + 2, Math.floor(b.length / 2.5));
  const typos = distance(a, b, Math.max(allowed, near));
  if (typos <= allowed) return "correct";
  if (b.length >= 5 && typos <= near) return "close";
  // Part of the answer, or the answer and more: on the right track.
  if (a.length >= 4 && (b.includes(a) || a.includes(b))) return "close";
  return "wrong";
}

/**
 * A nudge shown after a miss: the shape of the answer, with a letter more of
 * each word for every try used. Numbers stay hidden: a digit would be the answer.
 */
export function hintFor(answer: string, attempts: number): string {
  return answer
    .split(" ")
    .map((word) => {
      const chars = [...word];
      const letters = chars.filter((char) => /\p{L}/u.test(char)).length;
      let shown = Math.min(Math.max(0, attempts), Math.floor((letters - 1) / 2));
      return chars
        .map((char) => {
          if (/\p{N}/u.test(char)) return "•";
          if (!/\p{L}/u.test(char)) return char;
          return shown-- > 0 ? char : "•";
        })
        .join("");
    })
    .join(" ");
}

export interface Judgement {
  verdict: Verdict;
  /** The accepted answer that matched, as it is written in the answer key. */
  matched: string | null;
}

export function judge(input: string, accept: readonly string[]): Judgement {
  let close: string | null = null;
  for (const expected of accept) {
    const verdict = compare(input, expected);
    if (verdict === "correct") return { verdict, matched: expected };
    if (verdict === "close") close ??= expected;
  }
  return close ? { verdict: "close", matched: close } : { verdict: "wrong", matched: null };
}
