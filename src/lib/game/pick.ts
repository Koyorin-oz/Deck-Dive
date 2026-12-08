import type { Question } from "./types";

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Draws `count` questions from the pool, unseen ones first. */
export function pickQuestions(
  pool: readonly Question[],
  count: number,
  seen: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): Question[] {
  const fresh = shuffle(pool.filter((q) => !seen.has(q.id)), random);
  const used = shuffle(pool.filter((q) => seen.has(q.id)), random);
  return shuffle([...fresh, ...used].slice(0, count), random);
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
