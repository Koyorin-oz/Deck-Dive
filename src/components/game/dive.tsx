"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, FlameIcon, KeyboardIcon, LockIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { DepthGauge } from "@/components/game/depth-gauge";
import { TypedAnswer } from "@/components/game/typed-answer";
import { useAnimatedNumber, useServerClock } from "@/hooks/use-clock";
import { api, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { REVEAL_MS } from "@/lib/game/constants";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface DiveProps {
  code: string;
  state: PublicState;
  token: string;
  offset: number;
  apply: (state: PublicState) => void;
}

const LETTERS = ["A", "B", "C", "D"];

function Stat({ label, children, accent }: { label: string; children: React.ReactNode; accent?: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-display text-base leading-none tracking-[0.18em] text-drift uppercase">{label}</span>
      <span className={cn("font-display text-3xl leading-none tabular-nums sm:text-4xl", accent ?? "text-foam")}>
        {children}
      </span>
    </div>
  );
}

/** The countdown for the phase on screen. Isolated: it redraws every frame. */
function Timer({ state, offset }: { state: PublicState; offset: number }) {
  const { t } = useI18n();
  const now = useServerClock(offset, true);
  const revealing = state.phase === "reveal";
  const total = revealing ? REVEAL_MS : state.secondsPerQuestion * 1000;
  const remaining = state.phaseEndsAt && now > 0 ? Math.max(0, state.phaseEndsAt - now) : total;
  const ratio = Math.min(1, remaining / total);
  const seconds = Math.ceil(remaining / 1000);
  const urgent = !revealing && seconds <= 5;
  const last = state.qIndex + 1 >= state.questionCount;

  const ticked = useRef(-1);
  useEffect(() => {
    if (urgent && seconds > 0 && ticked.current !== seconds) {
      ticked.current = seconds;
      sfx.tick();
    }
  }, [urgent, seconds]);

  return (
    <div className="flex h-10 items-center gap-3">
      <div
        role="timer"
        aria-label={t("hud.time")}
        className="px-corners h-5 flex-1 bg-abyss/80 shadow-[inset_0_0_0_2px_var(--color-line)]"
      >
        <div
          className={cn(
            "h-full",
            revealing ? "bg-drift/50" : urgent ? "animate-blink bg-coral" : ratio < 0.5 ? "bg-gold" : "bg-lumen",
          )}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <span
        className={cn(
          "min-w-[3ch] text-right font-display leading-none tabular-nums",
          revealing ? "text-lg text-drift" : "text-4xl",
          !revealing && (urgent ? "glow-coral text-coral" : "text-foam"),
        )}
      >
        {revealing ? t(last ? "reveal.last" : "reveal.next", { s: seconds }) : seconds}
      </span>
    </div>
  );
}

export function Dive({ code, state, token, offset, apply }: DiveProps) {
  const { t, n } = useI18n();
  const question = state.question;
  const reveal = state.reveal;
  const me = state.players.find((p) => p.id === state.you?.id);
  const [sent, setSent] = useState<{ qIndex: number; choice: number } | null>(null);

  // What the server recorded wins; until it answers, show what was just pressed.
  const choice = state.you?.choice ?? (sent && sent.qIndex === state.qIndex ? sent.choice : null);
  const open = question?.type === "open";
  const canAnswer = state.phase === "question" && choice === null && !open;
  const depth = useAnimatedNumber(me?.depth ?? 0);
  const score = useAnimatedNumber(me?.score ?? 0);
  const answeredCount = state.players.filter((p) => p.answered).length;

  const answer = useCallback(
    async (index: number) => {
      if (!canAnswer) return;
      setSent({ qIndex: state.qIndex, choice: index });
      sfx.lock();
      try {
        apply((await api.answer(code, token, state.qIndex, { choice: index })).state);
      } catch (error) {
        setSent(null);
        toast.error(t(errorKey(error)));
      }
    },
    [canAnswer, state.qIndex, apply, code, token, t],
  );

  const optionCount = question?.options.length ?? 0;
  useEffect(() => {
    if (!canAnswer) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toUpperCase();
      const index = /^[1-4]$/.test(key) ? Number(key) - 1 : LETTERS.indexOf(key);
      if (index >= 0 && index < optionCount) void answer(index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canAnswer, optionCount, answer]);

  if (!question) return null;

  const tried = open ? (state.you?.attempts ?? 0) > 0 : choice !== null;
  const outcome = reveal ? (me?.last?.correct ? "correct" : tried ? "wrong" : "timeout") : null;
  const typed = state.you?.text ?? null;

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="panel flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5 py-4">
          <Stat label={t("hud.q")}>
            {state.qIndex + 1}
            <span className="text-drift">/{state.questionCount}</span>
          </Stat>
          <Stat label={t("hud.depth")} accent="glow-lumen text-lumen">
            {n(depth)} m
          </Stat>
          <Stat label={t("hud.score")} accent="text-gold">
            {n(score)}
          </Stat>
        </div>

        <Timer state={state} offset={offset} />

        <div key={question.index} className="animate-sink flex flex-col gap-4">
          <div className="panel flex flex-col gap-3 px-5 py-6 sm:px-7 sm:py-8">
            <span
              data-testid="question-type"
              data-type={question.type}
              className={cn(
                "px-corners flex w-fit items-center gap-2 px-2.5 py-0.5 font-display text-lg tracking-[0.12em] uppercase",
                open ? "bg-lumen/15 text-lumen" : "bg-gold/15 text-gold",
              )}
            >
              {open ? <KeyboardIcon className="size-4" /> : <FlameIcon className="size-4" />}
              {t(`q.badge.${question.type}`)}
            </span>
            <h1 className="font-display text-3xl leading-[1.1] text-foam sm:text-4xl">{question.prompt}</h1>
          </div>

          {open ? (
            <TypedAnswer code={code} token={token} state={state} apply={apply} />
          ) : (
          <ol className={cn("grid gap-3", question.options.length > 2 ? "sm:grid-cols-2" : "grid-cols-2")}>
            {question.options.map((option, index) => {
              const picked = choice === index;
              const right = reveal?.answer === index;
              const picks = reveal?.counts[index] ?? 0;
              return (
                <li key={index}>
                  <button
                    type="button"
                    disabled={!canAnswer}
                    aria-pressed={picked}
                    data-testid={`option-${index}`}
                    data-correct={reveal ? right : undefined}
                    onClick={() => void answer(index)}
                    className={cn(
                      "px-corners group flex h-full min-h-16 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-[background-color,box-shadow,opacity,transform] duration-100",
                      "bg-deep/85 shadow-[inset_0_0_0_2px_var(--color-line)]",
                      canAnswer &&
                        "cursor-pointer hover:bg-shallow hover:shadow-[inset_0_0_0_2px_var(--color-lumen)] focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)] active:translate-y-px",
                      !reveal && picked && "bg-lumen/15 shadow-[inset_0_0_0_3px_var(--color-lumen)]",
                      !reveal && choice !== null && !picked && "opacity-45",
                      reveal && right && "bg-kelp/15 shadow-[inset_0_0_0_3px_var(--color-kelp)]",
                      reveal && picked && !right && "animate-shake bg-coral/15 shadow-[inset_0_0_0_3px_var(--color-coral)]",
                      reveal && !right && !picked && "opacity-45",
                    )}
                  >
                    <span
                      className={cn(
                        "px-corners flex size-9 shrink-0 items-center justify-center font-display text-2xl",
                        reveal && right
                          ? "bg-kelp text-abyss"
                          : reveal && picked
                            ? "bg-coral text-abyss"
                            : picked
                              ? "bg-lumen text-abyss"
                              : "bg-shallow text-lumen",
                      )}
                    >
                      {reveal && right ? <CheckIcon className="size-5" /> : reveal && picked ? <XIcon className="size-5" /> : LETTERS[index]}
                    </span>
                    <span className="min-w-0 flex-1 font-display text-2xl leading-[1.1] break-words text-foam">
                      {option}
                    </span>
                    {state.players.length > 1 && (
                      // Always takes its place, so the options do not rewrap at the reveal.
                      <span
                        className={cn(
                          "min-w-[3ch] shrink-0 text-right font-display text-xl text-drift tabular-nums",
                          !reveal && "invisible",
                        )}
                      >
                        ×{picks}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
          )}
        </div>

        {!reveal && !open && (
          <p className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 font-display text-xl text-drift">
            {choice !== null ? (
              <span className="flex items-center gap-2 text-lumen">
                <LockIcon className="size-4" />
                {t("q.locked")}
              </span>
            ) : (
              <span className="hidden sm:inline">{t("q.keys", { n: question.options.length })}</span>
            )}
            {state.players.length > 1 && (
              <span className="ml-auto tabular-nums">
                {t("q.waiting", { n: answeredCount, total: state.players.length })}
              </span>
            )}
          </p>
        )}
        {!reveal && open && state.players.length > 1 && (
          <p className="text-right font-display text-xl text-drift tabular-nums">
            {t("q.waiting", { n: answeredCount, total: state.players.length })}
          </p>
        )}

        {reveal && outcome && (
          <section aria-live="polite" className="panel animate-sink flex flex-col gap-3 px-5 py-5 sm:px-7">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p
                data-testid="outcome"
                data-outcome={outcome}
                className={cn(
                  "font-display text-4xl leading-none",
                  outcome === "correct" ? "glow-gold text-gold" : "glow-coral text-coral",
                )}
              >
                {outcome === "correct"
                  ? `${t("reveal.correct")} ${t("reveal.points", { points: me?.last?.points ?? 0 })}`
                  : t(outcome === "timeout" ? "reveal.timeout" : "reveal.wrong")}
              </p>
              <p className="font-display text-2xl leading-none text-drift">
                {t(outcome === "correct" ? "reveal.sink" : "reveal.stay", { m: n(me?.depth ?? 0) })}
              </p>
            </div>
            {reveal.answerText !== null && (
              <div className="flex flex-col gap-2">
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-xl tracking-[0.14em] text-kelp uppercase">{t("reveal.answer")}</span>
                  <span data-testid="answer-text" className="font-display text-4xl leading-none text-foam">
                    {reveal.answerText}
                  </span>
                </p>
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-xl text-drift">
                  <span>
                    {t("reveal.yours")}{" "}
                    <span className={outcome === "correct" ? "text-kelp" : "text-coral"}>
                      {typed ?? t("reveal.none")}
                    </span>
                    {outcome === "correct" && typed !== null && typed.toLowerCase() !== reveal.answerText.toLowerCase() && (
                      <span className="text-drift"> · {t("reveal.counted")}</span>
                    )}
                  </span>
                  {state.players.length > 1 && (
                    <span className="tabular-nums">{t("reveal.found", { n: reveal.right, total: state.players.length })}</span>
                  )}
                </p>
                {reveal.misses.length > 0 && state.players.length > 1 && (
                  <p className="flex flex-wrap items-center gap-2 font-display text-lg text-drift">
                    {t("reveal.misses")}
                    {reveal.misses.map((miss) => (
                      <span key={miss} className="px-corners bg-coral/12 px-2 py-0.5 text-coral line-through">
                        {miss}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            )}
            {reveal.explanation !== "" && (
              <p className="text-base leading-relaxed text-foam/90">
                <span className="mr-2 font-display text-xl tracking-[0.14em] text-lumen uppercase">
                  {t("reveal.why")}
                </span>
                {reveal.explanation}
              </p>
            )}
            {reveal.source && (
              <p className="font-display text-lg text-drift">
                {reveal.source.slide
                  ? t("reveal.source", { deck: reveal.source.deck, slide: reveal.source.slide })
                  : reveal.source.deck}
              </p>
            )}
          </section>
        )}
      </div>

      <DepthGauge players={state.players} youId={state.you?.id ?? null} className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)]" />
    </div>
  );
}
