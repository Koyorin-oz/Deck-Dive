import { BASE_POINTS, MAX_POINTS, TRENCH_DEPTH_M } from "./constants";

/**
 * A right answer is worth half the points outright; the other half melts away
 * linearly with the time taken. A wrong answer scores nothing.
 */
export function pointsFor(correct: boolean, elapsedMs: number, totalMs: number): number {
  if (!correct) return 0;
  const remaining = Math.min(1, Math.max(0, 1 - elapsedMs / totalMs));
  return BASE_POINTS + Math.round((MAX_POINTS - BASE_POINTS) * remaining);
}

/** Depth in metres for a score: a perfect game reaches the trench floor. */
export function depthFor(score: number, questionCount: number): number {
  if (questionCount <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, score / (questionCount * MAX_POINTS)));
  return Math.round(ratio * TRENCH_DEPTH_M);
}
