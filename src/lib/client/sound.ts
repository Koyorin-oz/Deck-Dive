"use client";

import { soundStore } from "./prefs";

/** Chiptune blips, synthesised on the fly: no audio files to ship. */

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (soundStore.get() === false) return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

function tone(frequency: number, at: number, duration: number, type: OscillatorType = "square", volume = 0.05) {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + at;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export const sfx = {
  lock: () => tone(520, 0, 0.09),
  tick: () => tone(880, 0, 0.05, "square", 0.03),
  count: () => tone(440, 0, 0.12),
  go: () => {
    tone(660, 0, 0.12);
    tone(990, 0.12, 0.22);
  },
  correct: () => {
    tone(660, 0, 0.1);
    tone(880, 0.1, 0.1);
    tone(1320, 0.2, 0.2);
  },
  wrong: () => {
    tone(220, 0, 0.16, "sawtooth", 0.04);
    tone(165, 0.14, 0.26, "sawtooth", 0.04);
  },
  join: () => tone(740, 0, 0.08, "triangle", 0.06),
  pop: () => {
    tone(196, 0, 0.12, "sawtooth", 0.06);
    tone(98, 0.08, 0.34, "sawtooth", 0.06);
    tone(62, 0.2, 0.4, "square", 0.04);
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.2));
    tone(1319, 0.55, 0.5, "triangle", 0.07);
  },
};
