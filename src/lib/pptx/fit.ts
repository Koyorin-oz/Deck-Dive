import type { DeckText } from "@/lib/game/types";

function slideSize(slide: DeckText["slides"][number]): number {
  return slide.title.length + slide.notes.length + slide.lines.reduce((sum, line) => sum + line.length, 0);
}

export function decksSize(decks: DeckText[]): number {
  return decks.reduce((sum, deck) => sum + deck.slides.reduce((s, slide) => s + slideSize(slide), 0), 0);
}

/**
 * Shrinks a set of decks to a character budget by trimming every slide in
 * proportion, so a long course loses detail everywhere rather than its ending.
 */
export function fitDecks(decks: DeckText[], maxChars: number): DeckText[] {
  const total = decksSize(decks);
  if (total <= maxChars) return decks;
  const factor = maxChars / total;
  return decks.map((deck) => ({
    ...deck,
    slides: deck.slides.map((slide) => {
      let budget = Math.floor(slideSize(slide) * factor) - slide.title.length;
      const lines: string[] = [];
      for (const line of slide.lines) {
        if (budget <= 0) break;
        lines.push(line.slice(0, budget));
        budget -= line.length;
      }
      return { ...slide, lines, notes: slide.notes.slice(0, Math.max(0, budget)) };
    }),
  }));
}
