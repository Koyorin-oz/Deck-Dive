import { describe, expect, it } from "vitest";
import { mulberry32, pickQuestions } from "@/lib/game/pick";
import type { DeckText, Question } from "@/lib/game/types";
import { detectLanguage, generateOffline } from "@/lib/questions/offline";
import { sampleQuestions } from "@/lib/questions/sample";
import { dedupeQuestions, shapeQuestion, shuffleOptions } from "@/lib/questions/shape";

const deck: DeckText = {
  name: "Réseaux",
  slides: [
    {
      index: 1,
      title: "Le modèle OSI",
      lines: [
        "Le modèle OSI découpe la communication réseau en 7 couches",
        "La couche transport assure la livraison fiable des segments",
        "Le routage des paquets est réalisé par la couche réseau",
      ],
      notes: "",
    },
    {
      index: 2,
      title: "Protocoles de transport",
      lines: [
        "TCP : protocole orienté connexion qui garantit l'ordre des données",
        "UDP : protocole sans connexion privilégiant la rapidité",
        "Une poignée de main TCP se déroule en 3 étapes",
      ],
      notes: "Le contrôle de congestion réduit le débit quand le réseau sature.",
    },
    {
      index: 3,
      title: "Adressage IP",
      lines: [
        "Une adresse IPv4 est codée sur 32 bits",
        "Le masque de sous-réseau sépare la partie réseau de la partie hôte",
        "DHCP : service qui attribue automatiquement les adresses aux machines",
      ],
      notes: "",
    },
    {
      index: 4,
      title: "Résolution de noms",
      lines: [
        "DNS : annuaire qui traduit les noms de domaine en adresses",
        "Les serveurs racine connaissent les serveurs de chaque domaine de premier niveau",
      ],
      notes: "",
    },
  ],
};

function assertPlayable(q: Question) {
  expect(q.options.length === 4 || q.options.length === 2).toBe(true);
  expect(q.type).toBe(q.options.length === 2 ? "tf" : "mcq");
  expect(q.answer).toBeGreaterThanOrEqual(0);
  expect(q.answer).toBeLessThan(q.options.length);
  expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(q.options.length);
  expect(q.prompt.length).toBeGreaterThan(8);
}

describe("shapeQuestion", () => {
  it("rejects malformed generator output", () => {
    expect(shapeQuestion({ prompt: "Too few options?", options: ["a", "b", "c"], answer: 0 })).toBeNull();
    expect(shapeQuestion({ prompt: "Answer out of range?", options: ["a", "b", "c", "d"], answer: 4 })).toBeNull();
    expect(shapeQuestion({ prompt: "Duplicate options?", options: ["a", "A", "c", "d"], answer: 0 })).toBeNull();
    expect(shapeQuestion({ prompt: "Answer as text?", options: ["a", "b", "c", "d"], answer: "1" })).toBeNull();
    expect(shapeQuestion({ prompt: "short", options: ["a", "b", "c", "d"], answer: 0 })).toBeNull();
    expect(shapeQuestion({ prompt: "Options not a list?", options: "abcd", answer: 0 })).toBeNull();
  });

  it("trims text and keeps the source", () => {
    const q = shapeQuestion({
      prompt: "  What   is TCP? ",
      options: ["A protocol", "A cable", "A router", "A port"],
      answer: 0,
      explanation: "x".repeat(2000),
      source: { deck: "Réseaux", slide: 2 },
    });
    expect(q?.prompt).toBe("What is TCP?");
    expect(q?.explanation.length).toBeLessThanOrEqual(600);
    expect(q?.source).toEqual({ deck: "Réseaux", slide: 2 });
  });

  it("keeps the right answer right when options are shuffled", () => {
    const q = shapeQuestion({ prompt: "What is TCP exactly?", options: ["right", "w1", "w2", "w3"], answer: 0 });
    expect(q).not.toBeNull();
    for (let seed = 1; seed <= 20; seed++) {
      const shuffled = shuffleOptions(q as Question, mulberry32(seed));
      expect(shuffled.options[shuffled.answer]).toBe("right");
    }
  });

  it("drops questions that ask the same thing", () => {
    const a = shapeQuestion({ prompt: "What is TCP exactly?", options: ["a", "b", "c", "d"], answer: 0 }) as Question;
    const b = shapeQuestion({ prompt: "what is tcp, exactly ?", options: ["e", "f", "g", "h"], answer: 1 }) as Question;
    expect(dedupeQuestions([a, b])).toHaveLength(1);
  });
});

describe("generateOffline", () => {
  it("detects the language of the course", () => {
    expect(detectLanguage("Le modèle découpe la communication en couches et les protocoles")).toBe("fr");
    expect(detectLanguage("The model splits the communication in layers and the protocols")).toBe("en");
  });

  it("builds playable questions from slide text alone", () => {
    const questions = generateOffline([deck], 10, mulberry32(7));
    expect(questions.length).toBeGreaterThanOrEqual(8);
    questions.forEach(assertPlayable);
    expect(questions.every((q) => q.source?.deck === "Réseaux")).toBe(true);
    // French course, French wording.
    expect(questions.some((q) => /Complète|Vrai ou faux|Quel terme|Dans quelle partie/.test(q.prompt))).toBe(true);
  });

  it("is reproducible for a given seed", () => {
    const a = generateOffline([deck], 6, mulberry32(42)).map((q) => q.prompt);
    const b = generateOffline([deck], 6, mulberry32(42)).map((q) => q.prompt);
    expect(a).toEqual(b);
  });

  it("returns nothing when the slides hold no usable text", () => {
    const empty: DeckText = { name: "Images", slides: [{ index: 1, title: "", lines: ["Fig. 1"], notes: "" }] };
    expect(generateOffline([empty], 5)).toEqual([]);
  });
});

describe("sample deck", () => {
  it("is playable in both languages with matching answers", () => {
    const fr = sampleQuestions("fr", mulberry32(1));
    const en = sampleQuestions("en", mulberry32(1));
    expect(fr.length).toBe(en.length);
    expect(fr.length).toBeGreaterThanOrEqual(15);
    fr.forEach(assertPlayable);
    en.forEach(assertPlayable);
    // Same seed, same shuffle: the right option sits at the same place in both.
    expect(fr.map((q) => q.answer)).toEqual(en.map((q) => q.answer));
  });
});

describe("pickQuestions", () => {
  const pool: Question[] = Array.from({ length: 12 }, (_, i) => ({
    id: `q${i}`,
    type: "mcq",
    prompt: `Question number ${i}?`,
    options: ["a", "b", "c", "d"],
    answer: 0,
    explanation: "",
    source: null,
  }));

  it("prefers questions the last game did not use", () => {
    const seen = new Set(pool.slice(0, 8).map((q) => q.id));
    const picked = pickQuestions(pool, 6, seen, mulberry32(3));
    expect(picked).toHaveLength(6);
    expect(picked.filter((q) => !seen.has(q.id))).toHaveLength(4);
    expect(new Set(picked.map((q) => q.id)).size).toBe(6);
  });

  it("never returns more than the pool holds", () => {
    expect(pickQuestions(pool, 50)).toHaveLength(12);
  });
});
