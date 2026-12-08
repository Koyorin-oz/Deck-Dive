type Lang = "fr" | "en";

interface TypedText {
  q: string;
  /** The answer to show first, then synonyms and short forms in this language. */
  a: string[];
  why: string;
}

interface PickedText {
  q: string;
  /** Four options, the right one first. They are shuffled for each room. */
  options: [string, string, string, string];
  why: string;
}

export type StarterItem =
  | { kind: "typed"; fr: TypedText; en: TypedText }
  | { kind: "picked"; fr: PickedText; en: PickedText };

/** A question answered by typing. Answers in the other language are accepted too. */
export function typed(texts: Record<Lang, TypedText>): StarterItem {
  return { kind: "typed", ...texts };
}

/** A harder question, answered by picking one of four options. */
export function picked(texts: Record<Lang, PickedText>): StarterItem {
  return { kind: "picked", ...texts };
}
