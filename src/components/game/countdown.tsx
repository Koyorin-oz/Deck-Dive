"use client";

import { useEffect } from "react";
import { useServerClock } from "@/hooks/use-clock";
import { sfx } from "@/lib/client/sound";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function Countdown({ state, offset }: { state: PublicState; offset: number }) {
  const { t } = useI18n();
  const now = useServerClock(offset, true);
  const remaining = state.phaseEndsAt && now > 0 ? state.phaseEndsAt - now : 3000;
  // The last second of the countdown reads "Dive!" rather than "0".
  const seconds = Math.max(0, Math.min(3, Math.ceil(remaining / 1000) - 1));

  useEffect(() => {
    if (seconds > 0) sfx.count();
  }, [seconds]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24 text-center">
      <p className="font-display text-3xl tracking-[0.3em] text-drift uppercase">{t("countdown.label")}</p>
      <p
        key={seconds}
        className={cn(
          "animate-pop glow-lumen font-display leading-none text-foam tabular-nums",
          seconds > 0 ? "text-[11rem] sm:text-[14rem]" : "text-7xl tracking-[0.1em] uppercase sm:text-9xl",
        )}
      >
        {seconds > 0 ? seconds : t("countdown.go")}
      </p>
    </div>
  );
}
