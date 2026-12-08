"use client";

import { useEffect, useState } from "react";
import { Sprite } from "@/components/sea/sprite";
import { useI18n } from "@/lib/i18n/provider";

const STEPS = ["generating.1", "generating.2", "generating.3", "generating.4", "generating.5"] as const;

/** Full-screen wait while the questions are written: a model call can take a while. */
export function Generating() {
  const { t } = useI18n();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 2600);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-abyss/92 px-6 text-center backdrop-blur-sm"
    >
      <div className="relative flex size-44 items-center justify-center">
        {[0, 0.8, 1.6].map((delay) => (
          <span
            key={delay}
            className="animate-sonar absolute inset-0 rounded-full border-2 border-lumen"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        <Sprite id="angler" size={72} className="animate-bob" />
      </div>
      <div className="flex flex-col gap-2">
        <p className="glow-lumen font-display text-4xl tracking-[0.2em] text-foam uppercase">
          {t("generating.title")}
        </p>
        <p key={step} className="animate-sink font-display text-2xl text-drift">
          {t(STEPS[step])}
        </p>
      </div>
    </div>
  );
}
