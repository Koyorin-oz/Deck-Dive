import { shuffle } from "@/lib/game/pick";
import type { DeckText, Question } from "@/lib/game/types";
import { dedupeQuestions, shapeQuestion, shuffleOptions, type RawQuestion } from "./shape";

/**
 * Question generation with no model behind it. Most questions are typed: a
 * word missing from a sentence of the course, or the term a definition
 * describes. The rest are picked: "which section", a blank with four options,
 * and true/false when nothing else can be built from a line.
 * It keeps the game playable when no API key is configured.
 */

type Lang = "fr" | "en";

/** Share of facts whose first question is a typed one. */
const TYPED_SHARE = 0.75;

interface Fact {
  deck: string;
  slide: number;
  title: string;
  text: string;
}

interface Definition extends Fact {
  term: string;
  definition: string;
}

const FR_MARKERS = new Set("le la les des est une et du en pour dans que qui sur avec au aux ce ces sont par".split(" "));
const EN_MARKERS = new Set("the of and is to in that for with are as on by this an be it from or which".split(" "));

const STOPWORDS = new Set(
  (
    "about above after again against among because before being below between could during every " +
    "first further having other others should since their theirs there these those through under until " +
    "where which while would using based often called known example examples include includes including " +
    "allows makes means used given within without around always never still might things thing " +
    "alors ainsi aussi autre autres avant avoir cette celui celle chaque comme contre depuis donc " +
    "elles encore entre être leurs lorsque mêmes moins notre votre parce pendant permet permettent " +
    "plusieurs pouvoir quand quelque quelques selon seulement toute toutes toujours trois sous vers " +
    "exemple exemples notamment afin grâce dont cela ceux peut peuvent faire avec dans pour sont"
  ).split(" "),
);

const TEXT: Record<Lang, {
  cloze: string;
  blank: string;
  definition: string;
  section: string;
  tf: string;
  yes: string;
  no: string;
  slide: (n: number, title: string) => string;
  truth: (quote: string) => string;
  falsehood: (quote: string) => string;
  open: string;
  close: string;
}> = {
  fr: {
    cloze: "Complète la phrase du cours :",
    blank: "Quel mot manque dans cette phrase du cours ?",
    definition: "Quel terme correspond à cette définition ?",
    section: "Dans quelle partie du cours trouve-t-on cette idée ?",
    tf: "Vrai ou faux ?",
    yes: "Vrai",
    no: "Faux",
    slide: (n, title) => (title ? `Slide ${n} (${title})` : `Slide ${n}`),
    truth: (quote) => `C'est bien ce que dit le cours : ${quote}`,
    falsehood: (quote) => `Le cours dit en réalité : ${quote}`,
    open: "« ",
    close: " »",
  },
  en: {
    cloze: "Complete the sentence from the course:",
    blank: "Which word is missing from this sentence of the course?",
    definition: "Which term matches this definition?",
    section: "Which part of the course covers this idea?",
    tf: "True or false?",
    yes: "True",
    no: "False",
    slide: (n, title) => (title ? `Slide ${n} (${title})` : `Slide ${n}`),
    truth: (quote) => `That is what the course says: ${quote}`,
    falsehood: (quote) => `The course actually says: ${quote}`,
    open: "“",
    close: "”",
  },
};

export function detectLanguage(sample: string): Lang {
  let fr = 0;
  let en = 0;
  for (const word of sample.toLowerCase().split(/[^\p{L}]+/u).slice(0, 4000)) {
    if (FR_MARKERS.has(word)) fr++;
    if (EN_MARKERS.has(word)) en++;
  }
  return fr > en ? "fr" : "en";
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function collectFacts(decks: DeckText[]): Fact[] {
  const facts: Fact[] = [];
  const seen = new Set<string>();
  for (const deck of decks) {
    for (const slide of deck.slides) {
      const title = slide.title || (slide.lines.length > 1 && slide.lines[0].length <= 70 ? slide.lines[0] : "");
      const sentences = slide.notes.split(/(?<=[.!?])\s+/);
      for (const raw of [...slide.lines, ...sentences]) {
        const text = raw.trim();
        const words = wordCount(text);
        if (words < 4 || words > 45 || text === title) continue;
        if (/https?:\/\/|www\.|@/.test(text)) continue;
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        facts.push({ deck: deck.name, slide: slide.index, title, text });
      }
    }
  }
  return facts;
}

function asDefinition(fact: Fact): Definition | null {
  const match = /^(.{2,60}?)\s*(?::|–|—|\s-\s|=)\s*(.{16,})$/.exec(fact.text);
  if (!match) return null;
  const term = match[1].trim();
  if (wordCount(term) > 5 || /[.!?]$/.test(term)) return null;
  return { ...fact, term, definition: match[2].trim() };
}

function core(word: string): string {
  return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, "");
}

const NUMBER = /^\d+(?:[.,]\d+)?%?$/;

function isKeyword(word: string): boolean {
  // Elided forms ("l'ordre", "d'un") are not terms on their own.
  return /^\p{L}[\p{L}-]*$/u.test(word) && word.length >= 5 && !STOPWORDS.has(word.toLowerCase());
}

function kindOf(word: string): "number" | "acronym" | "proper" | "plain" {
  if (NUMBER.test(word)) return "number";
  if (/^\p{Lu}[\p{Lu}\d-]+$/u.test(word)) return "acronym";
  if (/^\p{Lu}/u.test(word)) return "proper";
  return "plain";
}

function numberVariants(token: string, random: () => number): string[] {
  const percent = token.endsWith("%");
  const body = percent ? token.slice(0, -1) : token;
  const comma = body.includes(",");
  const decimals = (body.split(/[.,]/)[1] ?? "").length;
  const value = Number(body.replace(",", "."));
  if (!Number.isFinite(value)) return [];

  const isYear = decimals === 0 && value >= 1000 && value <= 2100;
  const candidates = isYear
    ? [1, 2, 3, 5, 10, 20].flatMap((d) => [value - d, value + d])
    : [value * 2, value / 2, value * 10, value / 10, value + 1, value - 1, value + 5, value * 3, value + 10]
        .filter((v) => v > 0 && (!percent || v <= 100));

  const usable = candidates.filter((v) => decimals > 0 || (Number.isInteger(v) && v >= 1));
  const format = (v: number) => {
    const fixed = v.toFixed(decimals);
    return (comma ? fixed.replace(".", ",") : fixed) + (percent ? "%" : "");
  };
  const unique = [...new Set(usable.map(format))].filter((v) => v !== token);
  return shuffle(unique, random).slice(0, 3);
}

function matchCase(word: string, like: string): string {
  if (/^\p{Lu}/u.test(like) && !/^\p{Lu}/u.test(word)) return word[0].toUpperCase() + word.slice(1);
  if (/^\p{Ll}/u.test(like) && kindOf(word) === "proper") return word[0].toLowerCase() + word.slice(1);
  return word;
}

class Vocabulary {
  private readonly words = new Map<string, { word: string; count: number }>();

  constructor(facts: Fact[]) {
    for (const fact of facts) {
      const tokens = fact.text.split(/\s+/).map(core);
      tokens.forEach((word, position) => {
        if (!isKeyword(word)) return;
        // A capital on the first word of a line says nothing about the word.
        const kept = position === 0 && kindOf(word) === "proper" ? word.toLowerCase() : word;
        const entry = this.words.get(kept.toLowerCase());
        if (entry) entry.count++;
        else this.words.set(kept.toLowerCase(), { word: kept, count: 1 });
      });
    }
  }

  frequency(word: string): number {
    return this.words.get(word.toLowerCase())?.count ?? 0;
  }

  distractors(answer: string, avoid: string, random: () => number): string[] {
    const kind = kindOf(answer);
    const avoidLower = avoid.toLowerCase();
    const pool = [...this.words.values()]
      .map((e) => e.word)
      .filter((w) => w.toLowerCase() !== answer.toLowerCase() && !avoidLower.includes(w.toLowerCase()));
    const sameKind = pool.filter((w) => kindOf(w) === kind || (kind !== "acronym" && kindOf(w) !== "acronym"));
    const close = sameKind.filter((w) => Math.abs(w.length - answer.length) <= 4);
    const ranked = [...shuffle(close, random), ...shuffle(sameKind.filter((w) => !close.includes(w)), random)];
    return ranked.slice(0, 3).map((w) => matchCase(w, answer));
  }
}

interface Target {
  position: number;
  word: string;
  score: number;
}

function pickTarget(fact: Fact, vocabulary: Vocabulary, random: () => number): Target | null {
  const parts = fact.text.split(/(\s+)/);
  const targets: Target[] = [];
  parts.forEach((part, position) => {
    const word = core(part);
    if (word === "") return;
    const kind = kindOf(word);
    if (kind === "number") targets.push({ position, word, score: 3 });
    else if (isKeyword(word)) {
      const bonus = kind !== "plain" && position > 0 ? 1.5 : 0;
      const recurring = vocabulary.frequency(word) >= 2 ? 0.5 : 0;
      targets.push({ position, word, score: 1 + word.length / 20 + bonus + recurring });
    }
  });
  if (targets.length === 0) return null;
  targets.sort((a, b) => b.score - a.score);
  const best = targets.filter((t) => t.score >= targets[0].score - 0.6);
  return best[Math.floor(random() * best.length)];
}

function replaceAt(fact: Fact, target: Target, replacement: string): string {
  const parts = fact.text.split(/(\s+)/);
  parts[target.position] = parts[target.position].replace(target.word, replacement);
  return parts.join("");
}

function distractorsFor(fact: Fact, target: Target, vocabulary: Vocabulary, random: () => number): string[] {
  return kindOf(target.word) === "number"
    ? numberVariants(target.word, random)
    : vocabulary.distractors(target.word, fact.text, random);
}

export function generateOffline(
  decks: DeckText[],
  count: number,
  random: () => number = Math.random,
): Question[] {
  const facts = collectFacts(decks);
  if (facts.length === 0) return [];

  const lang = detectLanguage(facts.slice(0, 200).map((f) => f.text).join(" "));
  const t = TEXT[lang];
  const quote = (s: string) => `${t.open}${s}${t.close}`;
  const vocabulary = new Vocabulary(facts);
  const titles = [...new Set(facts.map((f) => f.title).filter((title) => title !== ""))];

  const explain = (fact: Fact) => `${t.slide(fact.slide, fact.title)} : ${quote(fact.text)}`;
  const source = (fact: Fact) => ({ deck: fact.deck, slide: fact.slide });

  type Kind = "term" | "blank" | "section" | "pick" | "tf";
  const build: Record<Kind, (fact: Fact) => RawQuestion | null> = {
    term: (fact) => {
      const definition = asDefinition(fact);
      if (!definition) return null;
      return {
        type: "open",
        prompt: `${t.definition} ${quote(definition.definition)}`,
        answers: [definition.term],
        explanation: explain(fact),
        source: source(fact),
      };
    },
    blank: (fact) => {
      const target = pickTarget(fact, vocabulary, random);
      if (!target) return null;
      return {
        type: "open",
        prompt: `${t.blank} ${quote(replaceAt(fact, target, "_____"))}`,
        answers: [target.word],
        explanation: explain(fact),
        source: source(fact),
      };
    },
    pick: (fact) => {
      const target = pickTarget(fact, vocabulary, random);
      if (!target) return null;
      const wrong = distractorsFor(fact, target, vocabulary, random);
      if (wrong.length < 3) return null;
      return {
        prompt: `${t.cloze} ${quote(replaceAt(fact, target, "_____"))}`,
        options: [target.word, ...wrong],
        answer: 0,
        explanation: explain(fact),
        source: source(fact),
      };
    },
    section: (fact) => {
      if (fact.title === "") return null;
      const others = shuffle(titles.filter((title) => title !== fact.title), random).slice(0, 3);
      if (others.length < 3) return null;
      return {
        prompt: `${t.section} ${quote(fact.text)}`,
        options: [fact.title, ...others],
        answer: 0,
        explanation: explain(fact),
        source: source(fact),
      };
    },
    tf: (fact) => {
      const truthful = random() < 0.5;
      if (truthful) {
        return {
          prompt: `${t.tf} ${quote(fact.text)}`,
          options: [t.yes, t.no],
          answer: 0,
          explanation: t.truth(quote(fact.text)),
          source: source(fact),
        };
      }
      const target = pickTarget(fact, vocabulary, random);
      const swap = target ? distractorsFor(fact, target, vocabulary, random)[0] : undefined;
      if (!target || !swap) return null;
      return {
        prompt: `${t.tf} ${quote(replaceAt(fact, target, swap))}`,
        options: [t.yes, t.no],
        answer: 1,
        explanation: t.falsehood(quote(fact.text)),
        source: source(fact),
      };
    },
  };

  // Each pass gives every fact one question, of a kind it has not had yet,
  // so questions spread over the whole course before any slide repeats.
  const typed: Kind[] = ["term", "blank"];
  const picked: Kind[] = ["section", "pick"];
  const used = new Map<Fact, Set<Kind>>();
  const questions: Question[] = [];
  for (let pass = 0; pass < 4 && questions.length < count; pass++) {
    for (const fact of shuffle(facts, random)) {
      if (questions.length >= count) break;
      const tried = used.get(fact) ?? new Set<Kind>();
      used.set(fact, tried);
      // Typed questions lead about three times in four; true/false is the last resort.
      const order: Kind[] =
        random() < TYPED_SHARE
          ? [...typed, ...shuffle(picked, random), "tf"]
          : [...shuffle(picked, random), ...typed, "tf"];
      for (const kind of order) {
        if (tried.has(kind)) continue;
        tried.add(kind);
        const raw = build[kind](fact);
        const question = raw && shapeQuestion(raw, random);
        if (question) {
          questions.push(shuffleOptions(question, random));
          break;
        }
      }
    }
  }
  return dedupeQuestions(questions).slice(0, count);
}
