"use client";

import { useEffect, useState } from "react";
import { WhyButton } from "@/components/game/why-wrong";
import { api } from "@/lib/client/api";
import type { ReviewItem } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** The end of a Daily Dive: each prompt you missed, with a "Why?" for what you typed. */
export function DailyMisses({ code, token }: { code: string; token: string }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ReviewItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .review(code, token)
      .then((review) => {
        if (!cancelled) setItems(review.items.filter((item) => !item.correct && item.misses.length > 0));
      })
      .catch(() => {
        // The revision sheet has the same list: nothing to add here.
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [code, token]);

  if (!items || items.length === 0) return null;
  return (
    <section data-testid="daily-misses" className="flex flex-col gap-3">
      <h2 className="pane-title">{t("why.daily")}</h2>
      <ol className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.index} className="panel flex flex-col gap-2 px-4 py-3">
            <p className="font-display text-base leading-none tracking-[0.2em] text-drift uppercase">
              {t("review.question", { n: item.index + 1 })}
            </p>
            <p className="font-display text-2xl leading-tight text-foam">{item.prompt}</p>
            <p className="flex flex-wrap gap-2 font-display text-lg text-drift">
              {item.misses.map((miss) => (
                <span key={miss} className="border border-coral/40 bg-coral/10 px-2 text-coral line-through">
                  {miss}
                </span>
              ))}
            </p>
            <WhyButton code={code} token={token} index={item.index} />
          </li>
        ))}
      </ol>
    </section>
  );
}
