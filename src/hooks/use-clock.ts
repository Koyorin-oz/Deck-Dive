"use client";

import { useEffect, useState } from "react";

/**
 * The server's clock, re-read every animation frame while `running`.
 * Timers are drawn against it, so every screen in the room agrees.
 */
export function useServerClock(offset: number, running: boolean): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const loop = () => {
      setNow(Date.now() + offset);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [offset, running]);

  return now;
}

/** Eases a displayed number towards its target, for score and depth counters. */
export function useAnimatedNumber(target: number, durationMs = 900): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    let frame = 0;
    let start: number | null = null;
    let from: number | null = null;
    const step = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      setValue((current) => {
        from ??= current;
        return Math.round(from + (target - from) * eased);
      });
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return value;
}

/** Whole seconds left before `endsAt` on the server's clock; null until the first frame. Redraws once a second. */
export function useSecondsLeft(endsAt: number | null, offset: number): number | null {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (endsAt === null) return;
    let frame = 0;
    const loop = () => {
      setSeconds(Math.max(0, Math.ceil((endsAt - Date.now() - offset) / 1000)));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [endsAt, offset]);

  return endsAt === null ? null : seconds;
}
