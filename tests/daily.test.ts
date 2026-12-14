import { describe, expect, it } from "vitest";
import {
  DAILY_QUESTIONS,
  dailyNumber,
  GEM_TIER,
  judgeTiered,
  nextDailyAt,
  shareText,
  tierOfPoints,
  tierPoints,
} from "@/lib/game/daily";
import { normalizeAnswer } from "@/lib/game/match";
import { parseAnswers, parseIdeas } from "@/lib/questions/daily-ai";
import { DAILY_BANK } from "@/lib/questions/daily-bank";
import { bankPrompts, completeSet, dailyQuestion } from "@/lib/questions/daily";

describe("daily calendar", () => {
  it("numbers days from the launch, turning at midnight in Paris", () => {
    // 23:30 UTC on 13 December is already 14 December in Paris.
    expect(dailyNumber(Date.UTC(2026, 11, 13, 23, 30))).toBe(1);
    expect(dailyNumber(Date.UTC(2026, 11, 13, 22, 59))).toBe(0);
    expect(dailyNumber(Date.UTC(2026, 11, 15, 12, 0))).toBe(2);
  });

  it("opens the next dive at Paris midnight, in winter and in summer", () => {
    expect(nextDailyAt(Date.UTC(2026, 11, 14, 20, 52))).toBe(Date.UTC(2026, 11, 14, 23, 0));
    expect(nextDailyAt(Date.UTC(2027, 6, 1, 10, 0))).toBe(Date.UTC(2027, 6, 1, 22, 0));
    // The night the clocks go forward: the next midnight is in summer time.
    expect(nextDailyAt(Date.UTC(2027, 2, 27, 12, 0))).toBe(Date.UTC(2027, 2, 27, 23, 0));
    expect(nextDailyAt(Date.UTC(2027, 2, 28, 12, 0))).toBe(Date.UTC(2027, 2, 28, 22, 0));
  });
});

describe("rarity scoring", () => {
  const accept = ["Pennsylvania", "Pennsylvanie", "Ohio", "Iowa", "Washington"];
  const tiers = [4, 4, 3, 2, 0];

  it("scores an answer by its tier, translations and typos included", () => {
    expect(judgeTiered("washington", accept, tiers)).toEqual({ verdict: "correct", tier: 0 });
    expect(judgeTiered("Pensylvania", accept, tiers)).toEqual({ verdict: "correct", tier: 4 });
    expect(judgeTiered("pennsylvanie", accept, tiers)).toEqual({ verdict: "correct", tier: 4 });
    expect(judgeTiered("Texas", accept, tiers).tier).toBeNull();
  });

  it("prefers an exact answer over a typo of another one", () => {
    expect(judgeTiered("Iowa", accept, tiers)).toEqual({ verdict: "correct", tier: 2 });
  });

  it("maps points back to tiers", () => {
    expect([0, 1, 2, 3, 4].map(tierPoints)).toEqual([10, 30, 60, 85, 100]);
    expect(tierOfPoints(0)).toBeNull();
    expect(tierOfPoints(85)).toBe(3);
    expect(tierOfPoints(100)).toBe(GEM_TIER);
  });

  it("shares the dive as squares, without any answer", () => {
    const text = shareText({ day: 3, depth: 5420, rounds: [100, 0, 10, 30, 60, 85, 10], url: "https://x.test/daily", locale: "en" });
    expect(text).toBe("DeckDive #3 🦑 -5,420 m\n💎⬛🟦🟩🟨🟧🟦\nhttps://x.test/daily");
  });
});

describe("daily questions", () => {
  it("has a bank of well-formed prompts, each with one gem and no duplicate answer", () => {
    expect(DAILY_BANK.length).toBeGreaterThanOrEqual(DAILY_QUESTIONS * 2);
    for (const prompt of DAILY_BANK) {
      expect(prompt.answers.filter((a) => a.tier === GEM_TIER)).toHaveLength(1);
      expect(prompt.answers.some((a) => a.tier === 0)).toBe(true);
      const forms = prompt.answers.flatMap((a) => [...new Set(a.forms.map(normalizeAnswer))]);
      expect(new Set(forms).size).toBe(forms.length);
    }
  });

  it("deals seven different bank prompts a day, the same for everyone", () => {
    const today = bankPrompts(5, DAILY_QUESTIONS);
    expect(today).toHaveLength(DAILY_QUESTIONS);
    expect(new Set(today.map((p) => p.en)).size).toBe(DAILY_QUESTIONS);
    expect(bankPrompts(5, DAILY_QUESTIONS)).toEqual(today);
    expect(completeSet(5, today.slice(0, 3)).map((p) => p.en)).toHaveLength(DAILY_QUESTIONS);
    expect(new Set(completeSet(5, today.slice(0, 3)).map((p) => p.en)).size).toBe(DAILY_QUESTIONS);
  });

  it("turns a prompt into a question whose shown answer is the gem", () => {
    const question = dailyQuestion(DAILY_BANK[1], 4, 2, "fr");
    expect(question.prompt).toBe(DAILY_BANK[1].fr);
    expect(question.accept[0]).toBe("Umm Al Quwain");
    expect(question.tiers?.[0]).toBe(GEM_TIER);
    expect(question.accept).toHaveLength(question.tiers?.length ?? 0);
    expect(question.explanation).toContain("Dubai");
  });
});

describe("model output", () => {
  it("keeps valid prompts and drops repeats", () => {
    const ideas = parseIdeas(
      JSON.stringify({
        prompts: [
          { en: "Name a US state that borders Canada", fr: "Cite un État frontalier du Canada" },
          { en: "Name a moon of Jupiter", fr: "Cite une lune de Jupiter" },
          { en: "Short", fr: "Court" },
        ],
      }),
      ["Name a US state that borders Canada"],
    );
    expect(ideas.map((i) => i.en)).toEqual(["Name a moon of Jupiter"]);
  });

  it("repairs an answer key: one gem, no duplicates, tiers in range", () => {
    const answers = parseAnswers(
      JSON.stringify({
        answers: [
          { forms: ["Io"], tier: 0 },
          { forms: ["Europa", "Europe"], tier: 0 },
          { forms: ["Ganymede"], tier: 1 },
          { forms: ["europa"], tier: 2 },
          { forms: ["Callisto"], tier: 2 },
          { forms: ["Amalthea"], tier: 4 },
          { forms: ["Himalia"], tier: 4 },
          { forms: ["Metis"], tier: 9 },
          { forms: ["Thebe"], tier: 3 },
        ],
      }),
    );
    expect(answers).not.toBeNull();
    expect(answers!.filter((a) => a.tier === GEM_TIER).map((a) => a.forms[0])).toEqual(["Amalthea"]);
    expect(answers!.map((a) => a.forms[0])).not.toContain("Metis");
    expect(answers!.filter((a) => a.forms.includes("europa"))).toHaveLength(0);
  });

  it("refuses a key too thin to play", () => {
    expect(parseAnswers(JSON.stringify({ answers: [{ forms: ["Io"], tier: 0 }] }))).toBeNull();
    expect(parseAnswers("not json")).toBeNull();
  });
});
