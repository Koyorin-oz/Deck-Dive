import type { DeckInfo, Question } from "@/lib/game/types";
import { shapeQuestion, shuffleOptions } from "../shape";
import { STARTERS, type StarterId } from "./catalog";
import type { StarterItem } from "./item";
import { algorithms } from "./packs/algorithms";
import { databases } from "./packs/databases";
import { ml } from "./packs/ml";
import { networks } from "./packs/networks";
import { ocean } from "./packs/ocean";

type Lang = "fr" | "en";

const PACKS: Record<StarterId, StarterItem[]> = { ml, networks, databases, algorithms, ocean };

/** A starter pack as a deck of the room. Zero slides marks it as built in. */
export function starterDeck(id: StarterId, lang: Lang): DeckInfo {
  const info = STARTERS.find((starter) => starter.id === id);
  return { name: info ? info.name[lang] : id, slides: 0 };
}

/** The questions of one pack, in the room's language, ready to play. */
export function starterQuestions(id: StarterId, lang: Lang, random: () => number = Math.random): Question[] {
  const other: Lang = lang === "fr" ? "en" : "fr";
  const source = { deck: starterDeck(id, lang).name, slide: null };
  const questions: Question[] = [];
  for (const item of PACKS[id]) {
    const question =
      item.kind === "typed"
        ? shapeQuestion(
            {
              type: "open",
              prompt: item[lang].q,
              // The other language's answers come last: typing the translation counts.
              answers: [...item[lang].a, ...item[other].a],
              explanation: item[lang].why,
              source,
            },
            random,
          )
        : shapeQuestion(
            { prompt: item[lang].q, options: item[lang].options, answer: 0, explanation: item[lang].why, source },
            random,
          );
    if (question) questions.push(shuffleOptions(question, random));
  }
  return questions;
}
