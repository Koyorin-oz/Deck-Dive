"use client";

import { AnchorIcon, PresentationIcon } from "lucide-react";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** What the dive is about: decks, length and where the questions came from. */
export function DeckList({ state }: { state: PublicState }) {
  const { t, n } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">{t("lobby.decks")}</h2>
        <span className="px-corners bg-shallow px-2.5 py-0.5 font-display text-lg text-gold">
          {t(`gen.${state.generator}`)}
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {state.decks.map((deck) => (
          <li key={deck.name} className="flex items-center gap-3">
            {deck.slides > 0 ? (
              <PresentationIcon className="size-5 shrink-0 text-gold" />
            ) : (
              <AnchorIcon className="size-5 shrink-0 text-gold" />
            )}
            <span className="min-w-0 flex-1 truncate font-display text-xl text-foam">{deck.name}</span>
            <span className="shrink-0 font-display text-lg text-drift">
              {deck.slides > 0 ? t("lobby.slides", { n: n(deck.slides) }) : t("starters.badge")}
            </span>
          </li>
        ))}
      </ul>
      <p className="font-display text-xl text-drift">
        {t("lobby.settings", { count: state.questionCount, seconds: state.secondsPerQuestion })}
      </p>
    </div>
  );
}
