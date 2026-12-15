"use client";

import { CheckIcon, XIcon } from "lucide-react";
import { WhyBlock } from "@/components/game/why-wrong";
import type { ReviewItem } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

const LETTERS = ["A", "B", "C", "D"];

/** One question of the dive: what was asked, what you picked, what was right and why. */
export function QuestionCard({
  item,
  playerCount,
  party = false,
  seat,
}: {
  item: ReviewItem;
  playerCount: number;
  /** A Lantern Party: one diver per question, so there is no class average to show. */
  party?: boolean;
  /** The room and your seat in it, to ask why your answers were wrong. */
  seat?: { code: string; token: string };
}) {
  const { t } = useI18n();
  const theirs = item.askedTo !== null;
  return (
    <article className="panel flex break-inside-avoid flex-col gap-4 p-5 sm:p-6" data-correct={item.correct}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={cn(
            "px-corners flex size-9 shrink-0 items-center justify-center text-abyss",
            item.correct ? "bg-kelp" : "bg-coral",
          )}
        >
          {item.correct ? <CheckIcon className="size-5" /> : <XIcon className="size-5" />}
        </span>
        <span className="font-display text-xl tracking-[0.14em] text-drift uppercase">
          {t("review.question", { n: item.index + 1 })}
        </span>
        {item.askedTo !== null && (
          <span className="border border-gold/40 bg-gold/10 px-2 font-display text-base leading-[22px] tracking-[0.08em] text-gold uppercase">
            {t("review.askedTo", { name: item.askedTo })}
          </span>
        )}
        <span className="ml-auto flex items-baseline gap-3 font-display text-xl tabular-nums">
          {item.elapsedMs !== null && (
            <span className="text-drift">{t("review.time", { s: (item.elapsedMs / 1000).toFixed(1) })}</span>
          )}
          {item.correct && item.points > 0 && <span className="text-gold">{t("review.points", { n: item.points })}</span>}
        </span>
      </header>

      <h3 className="font-display text-3xl leading-[1.1] text-foam">{item.prompt}</h3>

      {item.type === "open" && (
        <div className="flex flex-col gap-2">
          <p
            className={cn(
              "px-corners flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2",
              item.correct
                ? "bg-kelp/12 shadow-[inset_0_0_0_2px_var(--color-kelp)]"
                : "bg-coral/12 shadow-[inset_0_0_0_2px_var(--color-coral)]",
            )}
          >
            <span className={cn("font-display text-base tracking-wide uppercase", item.correct ? "text-kelp" : "text-coral")}>
              {t(theirs ? "review.theirs" : "review.yours")}
            </span>
            <span className={cn("font-display text-2xl leading-tight break-words text-foam", !item.correct && item.text && "line-through decoration-coral")}>
              {item.text ?? t(item.elapsedMs === null ? "review.noAnswer" : "review.typedNone")}
            </span>
          </p>
          <p className="px-corners flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-kelp/12 px-3 py-2 shadow-[inset_0_0_0_2px_var(--color-kelp)]">
            <span className="font-display text-base tracking-wide text-kelp uppercase">{t("review.correct")}</span>
            <span data-testid="review-answer" className="font-display text-2xl leading-tight break-words text-foam">
              {item.accept[0]}
            </span>
          </p>
          {item.accept.length > 1 && (
            <p className="font-display text-lg text-drift">
              {t("review.accepted")} {item.accept.slice(1, 13).join(" · ")}
              {item.accept.length > 13 && " · …"}
            </p>
          )}
        </div>
      )}

      {item.type !== "open" && (
        <ul className="flex flex-col gap-2">
          {item.options.map((option, index) => {
            const right = index === item.answer;
            const picked = index === item.choice;
            return (
              <li
                key={index}
                className={cn(
                  "px-corners flex items-center gap-3 px-3 py-2",
                  right
                    ? "bg-kelp/12 shadow-[inset_0_0_0_2px_var(--color-kelp)]"
                    : picked
                      ? "bg-coral/12 shadow-[inset_0_0_0_2px_var(--color-coral)]"
                      : "bg-abyss/40 shadow-[inset_0_0_0_1px_var(--color-line)]",
                )}
              >
                <span
                  className={cn(
                    "w-5 shrink-0 text-center font-display text-2xl",
                    right ? "text-kelp" : picked ? "text-coral" : "text-drift",
                  )}
                >
                  {LETTERS[index]}
                </span>
                <span className={cn("min-w-0 flex-1 font-display text-xl leading-tight break-words", right || picked ? "text-foam" : "text-drift")}>
                  {option}
                </span>
                <span className="flex shrink-0 flex-col items-end font-display text-base leading-tight tracking-wide uppercase">
                  {right && <span className="text-kelp">{t("review.correct")}</span>}
                  {picked && (
                    <span className={right ? "text-kelp" : "text-coral"}>{t(theirs ? "review.theirs" : "review.yours")}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {item.type !== "open" && item.choice === null && <p className="font-display text-xl text-coral">{t("review.noAnswer")}</p>}

      {item.explanation !== "" && (
        <p className="border-l-2 border-lumen pl-4 text-base leading-relaxed text-foam/90">
          <span className="mr-2 font-display text-xl tracking-[0.14em] text-lumen uppercase">{t("reveal.why")}</span>
          {item.explanation}
        </p>
      )}

      {seat && !item.correct && item.misses.length > 0 && (
        <WhyBlock code={seat.code} token={seat.token} index={item.index} />
      )}

      <footer className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-display text-lg text-drift">
        <span>
          {item.source &&
            (item.source.slide
              ? t("reveal.source", { deck: item.source.deck, slide: item.source.slide })
              : item.source.deck)}
        </span>
        {playerCount > 1 && !party && <span>{t("review.class", { pct: Math.round(item.successRate * 100) })}</span>}
      </footer>
    </article>
  );
}
