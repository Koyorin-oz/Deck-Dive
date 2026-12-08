import type { AvatarId } from "@/lib/game/types";

/**
 * The built-in question packs, for a dive with no PowerPoint at hand.
 * This file holds only what the picker shows: the questions and their
 * answers stay on the server.
 */

export const STARTER_IDS = ["ml", "networks", "databases", "algorithms", "ocean"] as const;
export type StarterId = (typeof STARTER_IDS)[number];

export interface StarterInfo {
  id: StarterId;
  mascot: AvatarId;
  name: { fr: string; en: string };
  blurb: { fr: string; en: string };
  /** Number of questions in the pack. */
  count: number;
}

export const STARTERS: readonly StarterInfo[] = [
  {
    id: "ml",
    mascot: "octo",
    name: { fr: "Machine Learning", en: "Machine Learning" },
    blurb: {
      fr: "Supervisé, surapprentissage, métriques, réseaux de neurones.",
      en: "Supervised learning, overfitting, metrics, neural networks.",
    },
    count: 15,
  },
  {
    id: "networks",
    mascot: "jelly",
    name: { fr: "Réseaux", en: "Networking" },
    blurb: {
      fr: "Modèle OSI, TCP et UDP, DNS, adressage IP.",
      en: "OSI model, TCP and UDP, DNS, IP addressing.",
    },
    count: 15,
  },
  {
    id: "databases",
    mascot: "crab",
    name: { fr: "Bases de données", en: "Databases" },
    blurb: {
      fr: "SQL, clés, jointures, transactions, normalisation.",
      en: "SQL, keys, joins, transactions, normalisation.",
    },
    count: 15,
  },
  {
    id: "algorithms",
    mascot: "squid",
    name: { fr: "Algorithmes", en: "Algorithms" },
    blurb: {
      fr: "Structures de données, tris, graphes, complexité.",
      en: "Data structures, sorting, graphs, complexity.",
    },
    count: 15,
  },
  {
    id: "ocean",
    mascot: "angler",
    name: { fr: "Culture océan", en: "Ocean trivia" },
    blurb: {
      fr: "Abysses, créatures et records des grands fonds. Sans prérequis.",
      en: "The deep, its creatures and its records. No course needed.",
    },
    count: 15,
  },
];

export function isStarterId(value: string): value is StarterId {
  return (STARTER_IDS as readonly string[]).includes(value);
}
