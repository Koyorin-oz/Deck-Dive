"use client";

import { AnchorIcon, PresentationIcon } from "lucide-react";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** What the dive is about: decks, length and where the questions came from. */
export function DeckList({ state }: { state: PublicState }) {
  const { t, n } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <h2 className="pane-title">{t("lobby.decks")}</h2>
      <ul className="flex flex-col gap-1.5">
        {state.decks.map((deck) => (
          <li key={deck.name} className="flex items-center gap-2.5">
            {deck.slides > 0 ? (
              <PresentationIcon className="size-4 shrink-0 text-gold" />
            ) : (
              <AnchorIcon className="size-4 shrink-0 text-gold" />
            )}
            <span className="min-w-0 flex-1 truncate font-display text-xl leading-tight text-foam">{deck.name}</span>
            <span className="shrink-0 font-display text-base text-drift">
              {deck.slides > 0 ? t("lobby.slides", { n: n(deck.slides) }) : t("starters.badge")}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-display text-base tracking-[0.06em] text-drift">
        {state.party
          ? t("party.settings", { lives: state.party.lives, seconds: state.secondsPerQuestion })
          : t("lobby.settings", { count: state.questionCount, seconds: state.secondsPerQuestion })}
        <span className="border border-gold/40 bg-gold/10 px-2 leading-[22px] text-gold">{t(`gen.${state.generator}`)}</span>
      </p>
    </div>
  );
}
