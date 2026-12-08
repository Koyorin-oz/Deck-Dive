import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeckText } from "@/lib/game/types";
import { decksSize, fitDecks } from "@/lib/pptx/fit";
import { aiConfig, generateWithAi, type AiConfig } from "@/lib/questions/ai";

const decks: DeckText[] = [
  {
    name: "Réseaux",
    slides: [
      { index: 1, title: "Couche transport", lines: ["TCP est fiable.", "UDP est sans connexion."], notes: "" },
      { index: 2, title: "Couche réseau", lines: ["Une adresse IPv4 est codée sur 32 bits."], notes: "" },
    ],
  },
];

const config: AiConfig = {
  apiKey: "test-key",
  baseUrl: "https://llm.test/v1",
  models: ["big", "small"],
  provider: "llm.test",
};

function completion(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}

const GOOD = JSON.stringify({
  questions: [
    {
      question: "Sur combien de bits est codée une adresse IPv4 ?",
      options: ["32 bits", "48 bits", "64 bits", "128 bits"],
      answer: 0,
      explanation: "Une adresse IPv4 tient sur 32 bits.",
      deck: 1,
      slide: 2,
    },
    { question: "Sans options", options: [], answer: 0 },
    {
      type: "open",
      question: "Quel protocole de transport fonctionne sans connexion ?",
      answers: ["UDP", "User Datagram Protocol"],
      // A typed question does not keep options a model added by habit.
      options: ["UDP", "TCP", "IP", "ARP"],
      answer: 0,
      explanation: "UDP envoie des datagrammes sans établir de connexion.",
      deck: 1,
      slide: 1,
    },
    { type: "open", question: "Expliquez pourquoi TCP est fiable.", answers: ["Parce qu'il numérote, acquitte et retransmet chaque segment perdu"] },
    { question: "TCP est un protocole fiable.", options: ["Vrai", "Faux"], answer: 0, explanation: "", deck: 9, slide: 1 },
  ],
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("aiConfig", () => {
  it("is off without a key", () => {
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("LLM_API_KEY", "");
    expect(aiConfig()).toBeNull();
  });

  it("defaults to Groq and accepts any OpenAI-compatible endpoint", () => {
    vi.stubEnv("LLM_API_KEY", "");
    vi.stubEnv("LLM_BASE_URL", "");
    vi.stubEnv("LLM_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "k");
    expect(aiConfig()?.provider).toBe("api.groq.com");

    vi.stubEnv("LLM_API_KEY", "k2");
    vi.stubEnv("LLM_BASE_URL", "https://example.test/v1/");
    vi.stubEnv("LLM_MODEL", "a, b");
    expect(aiConfig()).toEqual({ apiKey: "k2", baseUrl: "https://example.test/v1", models: ["a", "b"], provider: "example.test" });
  });
});

describe("generateWithAi", () => {
  it("turns a completion into playable questions and drops broken ones", async () => {
    const fetchMock = vi.fn(async () => completion(GOOD));
    vi.stubGlobal("fetch", fetchMock);

    const questions = await generateWithAi(config, decks, 5);
    expect(questions).toHaveLength(3);

    const udp = questions.find((q) => q.type === "open")!;
    expect(udp).toMatchObject({ options: [], answer: -1, accept: ["UDP", "User Datagram Protocol"] });
    expect(udp.source).toEqual({ deck: "Réseaux", slide: 1 });

    const ipv4 = questions.find((q) => q.prompt.includes("IPv4"))!;
    expect(ipv4.options[ipv4.answer]).toBe("32 bits");
    expect(ipv4.source).toEqual({ deck: "Réseaux", slide: 2 });
    // A deck number the model made up is not turned into a source.
    expect(questions.find((q) => q.type === "tf")!.source).toBeNull();

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://llm.test/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    expect(String(init.body)).toContain("[deck 1, slide 2]");
    // The model is asked for typed questions first, multiple choice for the hard ones.
    expect(String(init.body)).toContain('\\"type\\":\\"open\\"');
  });

  it("falls back to the second model when the first one fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(completion(GOOD));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(await generateWithAi(config, decks, 5)).toHaveLength(3);
    expect(JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body)).model).toBe("small");
  });

  it("returns nothing when the model does not answer in JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("Sorry, I cannot help with that.")));
    expect(await generateWithAi(config, decks, 5)).toEqual([]);
  });
});

describe("fitDecks", () => {
  const long: DeckText[] = [
    {
      name: "Long",
      slides: Array.from({ length: 10 }, (_, i) => ({
        index: i + 1,
        title: `Partie ${i + 1}`,
        lines: ["x".repeat(400), "y".repeat(400)],
        notes: "z".repeat(200),
      })),
    },
  ];

  it("leaves a course that fits untouched", () => {
    expect(fitDecks(decks, 10_000)).toBe(decks);
  });

  it("trims every slide rather than dropping the end of the course", () => {
    const fitted = fitDecks(long, 3000);
    expect(decksSize(fitted)).toBeLessThanOrEqual(3000);
    expect(fitted[0].slides).toHaveLength(10);
    expect(fitted[0].slides.every((slide) => slide.lines.length > 0 && slide.title !== "")).toBe(true);
  });
});
