"use client";

import { localStore } from "./local-store";

export interface DailyEntry {
  code: string;
  /** Set once the dive is over. */
  depth?: number;
  rounds?: number[];
}

/** Every Daily Dive played on this device, by number. */
export type DailyLog = Record<string, DailyEntry>;

export const dailyLogStore = localStore<DailyLog>("deckdive:daily");
const diverStore = localStore<string>("deckdive:diver");

/** The random id that stands for this device in the Daily Dive. */
export function diverId(): string {
  const known = diverStore.get();
  if (known && /^[a-f0-9]{32}$/.test(known)) return known;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  diverStore.set(id);
  return id;
}

export function recordDaily(day: number, entry: DailyEntry): void {
  const log: DailyLog = { ...(dailyLogStore.get() ?? {}), [day]: entry };
  // A couple of months is plenty for a streak.
  const kept = Object.keys(log)
    .map(Number)
    .sort((a, b) => b - a)
    .slice(0, 60);
  dailyLogStore.set(Object.fromEntries(kept.map((d) => [d, log[d]])));
}

/** Days in a row with a finished dive, counting today or, until it is played, yesterday. */
export function dailyStreak(log: DailyLog | null | undefined, today: number): number {
  if (!log) return 0;
  const done = (day: number) => log[day]?.rounds !== undefined;
  let day = done(today) ? today : today - 1;
  let streak = 0;
  while (done(day)) {
    streak++;
    day--;
  }
  return streak;
}
