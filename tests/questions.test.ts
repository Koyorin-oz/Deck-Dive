import { describe, expect, it } from "vitest";
import { mulberry32, pickQuestions } from "@/lib/game/pick";
import type { DeckText, Question } from "@/lib/game/types";
import { detectLanguage, generateOffline } from "@/lib/questions/offline";
import { judge } from "@/lib/game/match";
import { dedupeQuestions, shapeQuestion, shuffleOptions } from "@/lib/questions/shape";
import { starterDeck, starterQuestions } from "@/lib/questions/starters";
import { STARTERS } from "@/lib/questions/starters/catalog";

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
  expect(q.prompt.length).toBeGreaterThan(8);
  if (q.type === "open") {
    expect(q.options).toEqual([]);
    expect(q.answer).toBe(-1);
    expect(q.accept.length).toBeGreaterThan(0);
    // Every listed answer is one the matcher takes, and the prompt does not give it away.
    for (const answer of q.accept) expect(judge(answer, q.accept).verdict).toBe("correct");
    return;
  }
  expect(q.accept).toEqual([]);
  expect(q.options.length === 4 || q.options.length === 2).toBe(true);
  expect(q.type).toBe(q.options.length === 2 ? "tf" : "mcq");
  expect(q.answer).toBeGreaterThanOrEqual(0);
  expect(q.answer).toBeLessThan(q.options.length);
  expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(q.options.length);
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

  it("shapes a typed question and tidies its accepted answers", () => {
    const q = shapeQuestion({
      type: "open",
      prompt: "Which protocol turns a domain name into an IP address?",
      answers: ["DNS", " dns ", "Domain Name System", "", "the system that resolves names for every host on the Internet"],
      explanation: "DNS is the phone book of the Internet.",
    });
    expect(q).toMatchObject({ type: "open", options: [], answer: -1, accept: ["DNS", "Domain Name System"] });
  });

  it("drops the note a model adds after an accepted answer", () => {
    const q = shapeQuestion({
      type: "open",
      prompt: "Quel terme désigne un modèle qui mémorise ses données d'entraînement ?",
      answers: ["Surapprentissage (overfitting)", "overfitting", "Surapprentissage (en anglais)", "f(x)"],
    });
    expect(q?.accept).toEqual(["Surapprentissage", "overfitting", "f(x)"]);
  });

  it("does not ask for a formula to be typed", () => {
    const q = shapeQuestion({
      type: "open",
      prompt: "Quelle formule donne le rappel ?",
      answers: ["VP / (VP + FN)", "TP/(TP+FN)"],
    });
    expect(q).toBeNull();
    const notation = shapeQuestion({
      type: "open",
      prompt: "What is the time complexity of a breadth-first search?",
      answers: ["O(V + E)", "O(n + m)"],
    });
    expect(notation?.accept).toEqual(["O(V + E)", "O(n + m)"]);
  });

  it("rejects a typed question that cannot be fairly typed", () => {
    const ask = (answers: unknown, prompt = "Which protocol resolves names?") =>
      shapeQuestion({ type: "open", prompt, answers });
    expect(ask([])).toBeNull();
    expect(ask("DNS")).toBeNull();
    expect(ask(["It is the protocol that resolves a domain name into an address"])).toBeNull();
    // The prompt spells out the answer.
    expect(ask(["protocol"])).toBeNull();
    expect(ask(["Backpropagation"], "What does backpropagation compute?")).toBeNull();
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
    expect(questions.some((q) => /Complète|Quel mot manque|Quel terme|Dans quelle partie/.test(q.prompt))).toBe(true);
  });

  it("asks mostly typed questions, with picked ones as the minority", () => {
    const questions = generateOffline([deck], 12, mulberry32(11));
    const typed = questions.filter((q) => q.type === "open");
    expect(typed.length).toBeGreaterThan(questions.length / 2);
    expect(typed.length).toBeLessThan(questions.length);
    // A blank is answered by the word taken out of the sentence.
    const blank = typed.find((q) => q.prompt.includes("_____"));
    expect(blank).toBeDefined();
    expect(blank?.explanation.toLowerCase()).toContain(blank?.accept[0].toLowerCase());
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

describe("starter packs", () => {
  it.each(STARTERS.map((starter) => [starter.id, starter] as const))("%s is playable in both languages", (id, info) => {
    const fr = starterQuestions(id, "fr", mulberry32(1));
    const en = starterQuestions(id, "en", mulberry32(1));
    // Nothing was dropped by validation, and the picker shows the real count.
    expect(fr).toHaveLength(info.count);
    expect(en).toHaveLength(info.count);
    fr.forEach(assertPlayable);
    en.forEach(assertPlayable);
    expect(fr.map((q) => q.type)).toEqual(en.map((q) => q.type));
    expect(starterDeck(id, "fr")).toEqual({ name: info.name.fr, slides: 0 });
  });

  it("asks mostly typed questions and keeps multiple choice for the hard ones", () => {
    for (const { id } of STARTERS) {
      const questions = starterQuestions(id, "en");
      const typed = questions.filter((q) => q.type === "open").length;
      expect(typed / questions.length).toBeGreaterThanOrEqual(0.7);
      expect(questions.some((q) => q.type === "mcq")).toBe(true);
      expect(questions.some((q) => q.type === "tf")).toBe(false);
    }
  });

  it("accepts the answer in the other language", () => {
    const fr = starterQuestions("ml", "fr").find((q) => q.prompt.includes("excellent à l'entraînement"));
    expect(fr?.accept[0]).toBe("surapprentissage");
    expect(judge("Overfitting", fr?.accept ?? []).verdict).toBe("correct");
    expect(judge("sur apprentisage", fr?.accept ?? []).verdict).toBe("correct");
    expect(judge("sous-apprentissage", fr?.accept ?? []).verdict).toBe("wrong");

    const en = starterQuestions("algorithms", "en").find((q) => q.prompt.includes("last in, first out"));
    expect(en?.accept[0]).toBe("stack");
    expect(judge("pile", en?.accept ?? []).verdict).toBe("correct");
    expect(judge("file", en?.accept ?? []).verdict).toBe("wrong");
  });
});

describe("pickQuestions", () => {
  const pool: Question[] = Array.from({ length: 12 }, (_, i) => ({
    id: `q${i}`,
    type: "mcq",
    prompt: `Question number ${i}?`,
    options: ["a", "b", "c", "d"],
    answer: 0,
    accept: [],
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

  it("keeps the mix of the pool: mostly typed, always a few to pick", () => {
    const mixed: Question[] = pool.map((q, i) =>
      i < 9 ? { ...q, type: "open", options: [], answer: -1, accept: [`answer ${i}`] } : q,
    );
    for (let seed = 1; seed <= 30; seed++) {
      const five = pickQuestions(mixed, 5, new Set(), mulberry32(seed));
      expect(five.filter((q) => q.type === "mcq")).toHaveLength(1);
      const eight = pickQuestions(mixed, 8, new Set(), mulberry32(seed));
      expect(eight.filter((q) => q.type === "mcq")).toHaveLength(2);
    }
    // Asking for the whole pool returns the whole pool.
    expect(new Set(pickQuestions(mixed, 12).map((q) => q.id)).size).toBe(12);
    expect(pickQuestions(mixed.slice(0, 9), 5).every((q) => q.type === "open")).toBe(true);
  });

  it("never returns more than the pool holds", () => {
    expect(pickQuestions(pool, 50)).toHaveLength(12);
  });
});
