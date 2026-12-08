"use client";

import { useEffect } from "react";
import { DiveFrame } from "@/components/game/dive";
import { useSecondsLeft } from "@/hooks/use-clock";
import { sfx } from "@/lib/client/sound";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** The few seconds between the boat and the first question. */
export function Countdown({ state, offset }: { state: PublicState; offset: number }) {
  const { t } = useI18n();
  const left = useSecondsLeft(state.phaseEndsAt, offset);
  // The last second of the countdown reads "Dive!" rather than "0".
  const seconds = Math.max(0, Math.min(3, (left ?? 4) - 1));

  useEffect(() => {
    if (seconds > 0) sfx.count();
  }, [seconds]);

  return (
    <DiveFrame state={state}>
      <div className="relative z-10 mx-auto flex w-full max-w-[720px] flex-1 flex-col pt-[clamp(92px,23vh,220px)] pr-7 pl-4 sm:px-6">
        <div className="prompt-card animate-card px-5 py-5 sm:px-7 sm:py-6">
          <p className="font-display text-base leading-none tracking-[0.3em] text-coral uppercase">
            {t("countdown.sub", { count: state.questionCount, seconds: state.secondsPerQuestion })}
          </p>
          <p className="prompt-text mt-3 font-display text-[clamp(28px,4.6vw,40px)] leading-[1.05] text-foam">
            {t("countdown.ready")}
          </p>
          <p className="mt-3 truncate font-display text-base leading-none tracking-[0.14em] text-drift">
            <span aria-hidden>▼ </span>
            {state.decks.map((deck) => deck.name).join(" · ")}
            <span aria-hidden> ▼</span>
          </p>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-[11vh] z-20 flex justify-center px-4">
        <p className="pod px-5 py-2.5 font-display text-lg leading-none tracking-[0.14em] text-drift">
          {seconds > 0 ? (
            <>
              {t("countdown.pill", { s: "" })}
              <span key={seconds} className="animate-pop inline-block text-lumen tabular-nums">
                {seconds}
              </span>
            </>
          ) : (
            <span className="text-lumen uppercase">{t("countdown.go")}</span>
          )}
        </p>
      </div>
    </DiveFrame>
  );
}
