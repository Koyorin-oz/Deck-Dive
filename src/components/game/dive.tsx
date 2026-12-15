"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { DepthGauge } from "@/components/game/depth-gauge";
import { TypedAnswer } from "@/components/game/typed-answer";
import { WhyButton } from "@/components/game/why-wrong";
import { Sprite } from "@/components/sea/sprite";
import { useAnimatedNumber, useSecondsLeft, useServerClock } from "@/hooks/use-clock";
import { api, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { MAX_POINTS, TRENCH_DEPTH_M } from "@/lib/game/constants";
import { tierOfPoints } from "@/lib/game/daily";
import { explanationsOffered } from "@/lib/game/explain";
import type { AvatarId, PublicState } from "@/lib/game/types";
import type { MessageKey } from "@/lib/i18n/messages";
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

/** How a question ended for you, the way the result card names it. */
interface Tier {
  name: MessageKey;
  line: MessageKey;
  creature: AvatarId;
  tone: string;
  glow: string;
}

const MISSED: Record<"wrong" | "timeout", Tier> = {
  wrong: { name: "tier.wrong.name", line: "tier.wrong.line", creature: "crab", tone: "text-ember", glow: "rgb(255 159 67 / 0.55)" },
  timeout: { name: "tier.timeout.name", line: "tier.timeout.line", creature: "jelly", tone: "text-drift", glow: "rgb(125 147 184 / 0.4)" },
};

/** A right answer is named after how fast it came: the points say so. */
function tierFor(points: number): Tier {
  if (points >= 90) return { name: "tier.4.name", line: "tier.4.line", creature: "angler", tone: "text-gold", glow: "rgb(255 209 102 / 0.6)" };
  if (points >= 75) return { name: "tier.3.name", line: "tier.3.line", creature: "squid", tone: "text-violet", glow: "rgb(157 123 255 / 0.6)" };
  if (points >= 60) return { name: "tier.2.name", line: "tier.2.line", creature: "fish", tone: "text-lumen", glow: "rgb(77 227 255 / 0.55)" };
  return { name: "tier.1.name", line: "tier.1.line", creature: "turtle", tone: "text-plankton", glow: "rgb(143 163 196 / 0.45)" };
}

const RARITY: Omit<Tier, "name" | "line">[] = [
  { creature: "turtle", tone: "text-plankton", glow: "rgb(143 163 196 / 0.45)" },
  { creature: "fish", tone: "text-lumen", glow: "rgb(77 227 255 / 0.55)" },
  { creature: "jelly", tone: "text-kelp", glow: "rgb(110 231 183 / 0.55)" },
  { creature: "squid", tone: "text-violet", glow: "rgb(157 123 255 / 0.6)" },
  { creature: "angler", tone: "text-gold", glow: "rgb(255 209 102 / 0.6)" },
];

/** A right Daily Dive answer is named after how rare it was. */
function rarityFor(points: number): Tier {
  const tier = tierOfPoints(points) ?? 0;
  return { ...RARITY[tier], name: `rarity.${tier}.name` as MessageKey, line: `rarity.${tier}.line` as MessageKey };
}

/** The readouts at the top of a dive, the ruler on its right edge and your creature in the water. */
export function DiveFrame({ state, children }: { state: PublicState; children: React.ReactNode }) {
  const { t, n } = useI18n();
  const me = state.players.find((p) => p.id === state.you?.id);
  const depth = useAnimatedNumber(me?.depth ?? 0);
  const score = useAnimatedNumber(me?.score ?? 0);
  const current = Math.max(0, state.qIndex);
  const small = state.questionCount > 10;

  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="no-print fixed inset-x-0 top-2 z-20 flex justify-center px-2">
        <div className="flex w-full max-w-[520px] items-start justify-between gap-2">
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">{t("hud.depth")}</p>
            <p className="glow-lumen mt-1 font-display text-[32px] leading-none text-lumen tabular-nums">{n(depth)}m</p>
          </div>
          <div className="flex min-w-0 flex-col items-center gap-2 pt-2.5">
            <ol aria-hidden className={cn("flex", small ? "gap-[3px]" : "gap-1")}>
              {Array.from({ length: state.questionCount }, (_, index) => (
                <li
                  key={index}
                  className={cn(
                    small ? "size-1.5" : "size-2.5",
                    index < current
                      ? "bg-gold"
                      : index === current
                        ? "bg-coral shadow-[0_0_0_2px_var(--color-foam),0_0_8px_var(--color-coral)]"
                        : "bg-[#0b1526] shadow-[0_0_0_1px_var(--color-line)]",
                  )}
                />
              ))}
            </ol>
            <p className="font-display text-xs leading-none tracking-[0.3em] whitespace-nowrap text-drift uppercase">
              {t("hud.of", { n: current + 1, total: state.questionCount })}
            </p>
          </div>
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2 text-right">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">{t("hud.score")}</p>
            <p className="glow-coral mt-1 font-display text-[32px] leading-none text-coral tabular-nums">{n(score)}</p>
          </div>
        </div>
      </div>

      <DepthGauge players={state.players} youId={state.you?.id ?? null} className="top-[156px] bottom-[150px]" />

      {me && (
        <Sprite
          id={me.avatar}
          size={44}
          className="animate-bob no-print pointer-events-none fixed top-[58%] left-[4%] z-0 drop-shadow-[0_0_10px_rgb(255_93_143/0.5)] max-lg:hidden"
        />
      )}

      {children}
    </div>
  );
}

/** The round timer of the answer dock. */
function Sonar({ seconds, hot }: { seconds: number | null; hot: boolean }) {
  const { t } = useI18n();
  return (
    <div role="timer" aria-label={t("hud.time")} className="sonar" data-hot={hot}>
      <span
        className={cn(
          "absolute inset-0 z-[1] flex items-center justify-center font-display text-2xl leading-none tabular-nums",
          hot ? "glow-coral text-coral" : "glow-lumen text-lumen",
        )}
      >
        {seconds ?? ""}
      </span>
    </div>
  );
}

/** The line under the answer box that burns down with the clock. Isolated: it redraws every frame. */
function Fuse({ state, offset, hot }: { state: PublicState; offset: number; hot: boolean }) {
  const now = useServerClock(offset, true);
  const total = state.secondsPerQuestion * 1000;
  const ratio = state.phaseEndsAt && now > 0 ? Math.min(1, Math.max(0, (state.phaseEndsAt - now) / total)) : 1;
  return (
    <div className="fuse" data-hot={hot}>
      <span style={{ transform: `scaleX(${ratio})` }} />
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
  const asking = state.phase === "question";
  const canAnswer = asking && choice === null && !open;
  const answeredCount = state.players.filter((p) => p.answered).length;
  const crowd = state.players.length > 1;

  const seconds = useSecondsLeft(state.phaseEndsAt, offset);
  const hot = asking && seconds !== null && seconds <= 5;
  const burning = hot && seconds !== null && seconds <= 3;

  useEffect(() => {
    if (hot && seconds !== null && seconds > 0) sfx.tick();
  }, [hot, seconds]);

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
  const points = me?.last?.points ?? 0;
  const daily = state.daily !== null;
  const tier =
    outcome === null ? null : outcome === "correct" ? (daily ? rarityFor : tierFor)(points) : MISSED[outcome];
  const yours = open ? (state.you?.text ?? null) : choice !== null ? question.options[choice] : null;
  const sunk = Math.round((points / (state.questionCount * MAX_POINTS)) * TRENCH_DEPTH_M);
  const last = state.qIndex + 1 >= state.questionCount;

  const options = !open && (
    <ol className={cn("grid gap-2.5", question.options.length > 2 ? "sm:grid-cols-2" : "grid-cols-2")}>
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
                "flex h-full min-h-14 w-full items-center gap-3 border-2 border-line bg-[rgb(11_21_38/0.92)] px-3 py-2.5 text-left outline-none transition-[background-color,border-color,box-shadow,opacity,transform] duration-150",
                canAnswer &&
                  "cursor-pointer hover:border-lumen hover:shadow-[0_0_14px_rgb(77_227_255/0.3)] focus-visible:border-lumen focus-visible:shadow-[0_0_14px_rgb(77_227_255/0.3)] active:translate-y-px",
                !reveal && picked && "border-lumen bg-lumen/12 shadow-[0_0_14px_rgb(77_227_255/0.3)]",
                !reveal && choice !== null && !picked && "opacity-45",
                reveal && right && "border-kelp bg-kelp/12",
                reveal && picked && !right && "animate-shake border-coral bg-coral/12",
                reveal && !right && !picked && "opacity-45",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center font-display text-2xl leading-none",
                  reveal && right
                    ? "bg-kelp text-abyss"
                    : reveal && picked
                      ? "bg-coral text-abyss"
                      : picked
                        ? "bg-lumen text-abyss"
                        : "bg-shallow text-lumen shadow-[0_0_0_1px_var(--color-line)]",
                )}
              >
                {reveal && right ? <CheckIcon className="size-5" /> : reveal && picked ? <XIcon className="size-5" /> : LETTERS[index]}
              </span>
              <span className="min-w-0 flex-1 font-display text-2xl leading-[1.05] break-words text-foam">{option}</span>
              {crowd && (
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
  );

  return (
    <DiveFrame state={state}>
      {hot && <div aria-hidden className="hot-edge no-print" />}

      <div
        className={cn(
          "relative z-10 mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-4 pr-7 pb-[190px] pl-4 sm:px-6",
          reveal ? "pt-[clamp(88px,13vh,150px)]" : "pt-[clamp(92px,23vh,220px)]",
        )}
      >
        {!reveal && (
          <div key={question.index} className="flex flex-col gap-4">
            <div className="prompt-card animate-card px-5 py-5 sm:px-7 sm:py-6">
              <p
                data-testid="question-type"
                data-type={question.type}
                className="font-display text-base leading-none tracking-[0.3em] text-coral uppercase"
              >
                {t("hud.of", { n: state.qIndex + 1, total: state.questionCount })}
              </p>
              <h1 className="prompt-text mt-3 font-display text-[clamp(28px,4.6vw,40px)] leading-[1.05] text-foam">
                {question.prompt}
              </h1>
              <p className="mt-3 font-display text-base leading-none tracking-[0.14em] text-drift">
                <span aria-hidden>▼ </span>
                {t(`q.sub.${question.type}`)}
                <span aria-hidden> ▼</span>
              </p>
            </div>
            {options}
          </div>
        )}

        {reveal && outcome && tier && (
          <div key={`r${question.index}`} className="flex flex-col gap-5">
            <section aria-live="polite" className="animate-sink flex flex-col items-center gap-2.5 text-center">
              <Sprite
                id={tier.creature}
                size={64}
                className="animate-bob"
                style={{ filter: `drop-shadow(0 0 16px ${tier.glow})` }}
              />
              <p
                data-testid="outcome"
                data-outcome={outcome}
                className={cn("font-display text-5xl leading-none tracking-[0.2em] uppercase max-sm:text-4xl max-sm:tracking-[0.12em]", tier.tone)}
                style={{ textShadow: `0 0 18px ${tier.glow}` }}
              >
                {t(tier.name)}
              </p>
              {yours !== null && yours !== "" && (
                <p className="max-w-full font-display text-2xl leading-tight break-words text-foam">“{yours}”</p>
              )}
              <p className="font-display text-2xl leading-none">
                <span className={tier.tone}>{t("reveal.pts", { points })}</span>
                <span className="text-drift"> · </span>
                <span className="text-foam">
                  {outcome === "correct" ? t("reveal.sinkBy", { m: n(sunk) }) : t("reveal.hold", { m: n(me?.depth ?? 0) })}
                </span>
              </p>
              <p className="font-display text-lg leading-snug tracking-[0.12em] text-drift">{t(tier.line)}</p>
            </section>

            <section className="panel animate-sink flex flex-col gap-3 px-5 py-4 [animation-delay:0.12s]">
              <h1 className="font-display text-xl leading-snug text-drift">{question.prompt}</h1>
              {reveal.answerText !== null && (
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-lg tracking-[0.22em] text-kelp uppercase">
                    {t(daily ? "reveal.gem" : "reveal.answer")}
                  </span>
                  <span data-testid="answer-text" className="font-display text-4xl leading-none text-foam">
                    {reveal.answerText}
                  </span>
                </p>
              )}
              {options}
              {outcome === "wrong" && yours !== null && yours !== "" && explanationsOffered(state.generator) && (
                <WhyButton code={code} token={token} index={question.index} />
              )}
              {(crowd || (outcome === "correct" && open)) && (
                <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-display text-lg text-drift">
                  {outcome === "correct" &&
                    yours !== null &&
                    reveal.answerText !== null &&
                    yours.toLowerCase() !== reveal.answerText.toLowerCase() && (
                      <span className="text-kelp">
                        “{yours}” · {t("reveal.counted")}
                      </span>
                    )}
                  {crowd && (
                    <span className="tabular-nums">
                      {t("reveal.found", { n: reveal.right, total: state.players.length })}
                    </span>
                  )}
                </p>
              )}
              {reveal.misses.length > 0 && crowd && (
                <p className="flex flex-wrap items-center gap-2 font-display text-lg text-drift">
                  {t("reveal.misses")}
                  {reveal.misses.map((miss) => (
                    <span key={miss} className="border border-coral/40 bg-coral/10 px-2 text-coral line-through">
                      {miss}
                    </span>
                  ))}
                </p>
              )}
              {reveal.explanation !== "" && (
                <p className="font-display text-xl leading-snug text-foam/90">
                  <span className="mr-2 text-lg tracking-[0.22em] text-lumen uppercase">
                    {t(daily ? "reveal.common" : "reveal.why")}
                  </span>
                  {reveal.explanation}
                </p>
              )}
              {reveal.source && (
                <p className="font-display text-base tracking-[0.08em] text-drift">
                  {reveal.source.slide
                    ? t("reveal.source", { deck: reveal.source.deck, slide: reveal.source.slide })
                    : reveal.source.deck}
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      <div className="dock-wash no-print fixed inset-x-0 bottom-0 z-20 px-3 pt-12 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto w-full max-w-[640px]">
          {reveal ? (
            <div className="flex justify-center pb-3">
              <p className="flex h-12 items-center gap-3 bg-shallow px-6 font-display text-xl leading-none tracking-[0.2em] whitespace-nowrap text-foam uppercase max-sm:px-4 max-sm:text-base max-sm:tracking-[0.1em] shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_0_18px_rgb(255_93_143/0.35)]">
                {t(last ? "reveal.last" : "reveal.next", { s: seconds ?? "" })}
                <span aria-hidden className="animate-float">
                  ▼
                </span>
              </p>
            </div>
          ) : open ? (
            <TypedAnswer
              key={state.qIndex}
              code={code}
              token={token}
              state={state}
              apply={apply}
              burning={burning}
              waiting={crowd ? t("q.waiting", { n: answeredCount, total: state.players.length }) : null}
              timer={<Sonar seconds={seconds} hot={hot} />}
              fuse={<Fuse state={state} offset={offset} hot={hot} />}
            />
          ) : (
            <div className="flex items-start gap-3">
              <Sonar seconds={seconds} hot={hot} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p
                  className={cn(
                    "flex h-[46px] items-center overflow-hidden border-2 bg-[#0b1526] px-3.5 font-display text-xl leading-none tracking-[0.06em] whitespace-nowrap max-sm:text-lg",
                    choice !== null ? "border-lumen/65 text-lumen" : burning ? "border-coral text-coral" : "border-line text-drift",
                  )}
                >
                  {choice !== null ? (
                    t(crowd ? "q.sent" : "q.locked")
                  ) : (
                    <>
                      {t("q.pick")}
                      <span className="max-sm:hidden">&nbsp;· {t("q.keys", { n: question.options.length })}</span>
                    </>
                  )}
                </p>
                <Fuse state={state} offset={offset} hot={hot} />
                {crowd && (
                  <p className="text-right font-display text-base leading-none text-drift tabular-nums">
                    {t("q.waiting", { n: answeredCount, total: state.players.length })}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </DiveFrame>
  );
}
