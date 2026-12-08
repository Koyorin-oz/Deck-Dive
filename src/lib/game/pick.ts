import type { Question } from "./types";

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Draws `count` questions from the pool, unseen ones first. Typed and picked
 * questions keep the proportions of the pool, so every dive has the same feel:
 * mostly typing, with a few multiple-choice questions among them.
 */
export function pickQuestions(
  pool: readonly Question[],
  count: number,
  seen: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): Question[] {
  const fresh = (questions: Question[]) => [
    ...shuffle(questions.filter((q) => !seen.has(q.id)), random),
    ...shuffle(questions.filter((q) => seen.has(q.id)), random),
  ];
  const typed = fresh(pool.filter((q) => q.type === "open"));
  const picked = fresh(pool.filter((q) => q.type !== "open"));
  const total = Math.min(count, pool.length);

  let share = Math.round((total * picked.length) / Math.max(1, pool.length));
  // A pool with both kinds shows both, as soon as the dive is long enough.
  if (typed.length > 0 && picked.length > 0 && total >= 4) share = Math.min(Math.max(share, 1), total - 1);
  const typedCount = Math.min(total - Math.min(share, picked.length), typed.length);
  return shuffle([...typed.slice(0, typedCount), ...picked.slice(0, total - typedCount)], random);
}

/** Small seedable generator, so question generation can be tested. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
