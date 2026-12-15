"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpenCheckIcon, RotateCwIcon } from "lucide-react";
import { toast } from "sonner";
import { Chat } from "@/components/game/chat";
import { perches, Rock } from "@/components/game/ring";
import { WhyButton } from "@/components/game/why-wrong";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSecondsLeft } from "@/hooks/use-clock";
import { useRematch } from "@/hooks/use-rematch";
import { api, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { MAX_ANSWER_CHARS } from "@/lib/game/constants";
import { explanationsOffered } from "@/lib/game/explain";
import type { PublicPlayer, PublicState, Verdict } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface PartyRoomProps {
  code: string;
  state: PublicState;
  token: string;
  offset: number;
  apply: (state: PublicState) => void;
}

const LETTERS = ["A", "B", "C", "D"];

const HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];

/** One life, drawn in pixels. */
function Heart({ full, size = 14 }: { full: boolean; size?: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 7 6"
      width={size}
      height={(size * 6) / 7}
      shapeRendering="crispEdges"
      className={full ? "drop-shadow-[0_0_4px_rgb(255_93_143/0.7)]" : undefined}
    >
      {HEART.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "#" ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={full ? "#ff5d8f" : "#1b3050"} />
          ) : null,
        ),
      )}
    </svg>
  );
}

function Hearts({ lives, of, size }: { lives: number; of: number; size?: number }) {
  return (
    <span className="flex items-center gap-0.5">
      {Array.from({ length: of }, (_, index) => (
        <Heart key={index} full={index < lives} size={size} />
      ))}
    </span>
  );
}

const LANTERN = [
  "....aaaa....",
  "...a....a...",
  "...a....a...",
  "..kkkkkkkk..",
  "..kggggggk..",
  "..kgyyyygk..",
  "..kgywwygk..",
  "..kgywwygk..",
  "..kgyyyygk..",
  "..kggggggk..",
  "..kkkkkkkk..",
  "...kkkkkk...",
];

const LIT: Record<string, string> = { a: "#8fa3c4", k: "#27416b", g: "#ffb347", y: "#ffd166", w: "#fff7d6" };
const DARK: Record<string, string> = { a: "#52688c", k: "#1b3050", g: "#16284a", y: "#16284a", w: "#1b3050" };

/** The lantern everyone tries to get rid of. It flickers when its fuse is nearly out. */
function Lantern({ size = 44, hot = false, lit = true }: { size?: number; hot?: boolean; lit?: boolean }) {
  const palette = lit ? LIT : DARK;
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="lantern"
      data-hot={hot}
      data-lit={lit}
    >
      {LANTERN.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={palette[cell]} />,
        ),
      )}
    </svg>
  );
}

const SPARKS = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * Math.PI * 2;
  const reach = 46 + (index % 3) * 22;
  return {
    dx: `${Math.round(Math.cos(angle) * reach)}px`,
    dy: `${Math.round(Math.sin(angle) * reach)}px`,
    color: ["#ffd166", "#ff5d8f", "#ff9f43", "#fff7d6"][index % 4],
  };
});

/** What is left of a lantern that just went out. */
function Burst() {
  return (
    <span aria-hidden className="lantern-burst pointer-events-none absolute inset-0">
      {SPARKS.map((spark, index) => (
        <span
          key={index}
          style={{ "--dx": spark.dx, "--dy": spark.dy, background: spark.color } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

/**
 * A Lantern Party, from the first spark to the last diver afloat: the question
 * on top, everyone in a ring around the lantern, and the answer dock below,
 * which only the lantern's holder can use.
 */
export function PartyRoom({ code, state, token, offset, apply }: PartyRoomProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<{ qIndex: number; text: string }>({ qIndex: -1, text: "" });
  const [miss, setMiss] = useState<{ qIndex: number; text: string; verdict: Verdict } | null>(null);
  const [pending, setPending] = useState(false);

  const party = state.party;
  const question = state.question;
  const reveal = state.reveal;
  const youId = state.you?.id ?? null;
  const me = state.players.find((p) => p.id === youId);
  const { pending: leaving, rematch, joinNext } = useRematch(code, token, me);
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const holder = party?.holderId ? byId.get(party.holderId) : undefined;
  const popped = party?.popped ? byId.get(party.popped.id) : undefined;
  const winner = party?.winnerId ? byId.get(party.winnerId) : undefined;
  const asking = state.phase === "question";
  const yours = asking && holder !== undefined && holder.id === youId;
  const open = question?.type === "open";
  const hot = asking && (party?.hot ?? false);
  const seats = perches(state.players, youId);
  const startLives = party?.lives ?? 0;
  const seconds = useSecondsLeft(state.phaseEndsAt, offset);
  const value = typed.qIndex === state.qIndex ? typed.text : "";
  const missed = miss && miss.qIndex === state.qIndex ? miss : null;
  const qIndex = state.qIndex;

  // The lantern lands in your hands: the answer box is ready before you reach for it.
  useEffect(() => {
    if (yours && open) input.current?.focus({ preventScroll: true });
  }, [yours, open, qIndex, missed]);

  useEffect(() => {
    if (yours) sfx.join();
  }, [yours, qIndex]);

  useEffect(() => {
    if (!hot || !yours) return;
    sfx.tick();
    const timer = setInterval(() => sfx.tick(), 480);
    return () => clearInterval(timer);
  }, [hot, yours]);

  // The room reads what the holder types. Sent a moment after the last key, not on every one.
  useEffect(() => {
    if (!yours || !open) return;
    const timer = setTimeout(() => {
      void api.draft(code, token, qIndex, value.trim().slice(0, MAX_ANSWER_CHARS)).catch(() => undefined);
    }, 220);
    return () => clearTimeout(timer);
  }, [yours, open, value, code, token, qIndex]);

  const send = useCallback(
    async (submission: { text: string } | { choice: number } | { pass: true }) => {
      if (!yours || pending) return;
      setPending(true);
      try {
        const result = await api.answer(code, token, qIndex, submission);
        apply(result.state);
        if (result.verdict === "correct") {
          sfx.correct();
        } else {
          sfx.wrong();
          if ("text" in submission) setMiss({ qIndex, text: submission.text, verdict: result.verdict });
        }
        setTyped({ qIndex, text: "" });
      } catch (error) {
        toast.error(t(errorKey(error)));
      } finally {
        setPending(false);
      }
    },
    [yours, pending, code, token, qIndex, apply, t],
  );

  const optionCount = question?.options.length ?? 0;
  const picking = yours && !open;
  useEffect(() => {
    if (!picking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      // Letters typed in the chat are not picks.
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const key = event.key.toUpperCase();
      const index = /^[1-4]$/.test(key) ? Number(key) - 1 : LETTERS.indexOf(key);
      if (index >= 0 && index < optionCount) void send({ choice: index });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picking, optionCount, send]);

  if (!party) return null;

  const over = state.phase === "finished";
  const lit = state.phase === "countdown" ? null : over ? winner : (holder ?? popped);
  const at = lit ? seats.get(lit.id) : undefined;
  // The lantern floats between its holder and the middle of the ring.
  const lantern = at ? { x: 50 + (at.x - 50) * 0.5, y: 50 + (at.y - 50) * 0.46 } : { x: 50, y: 50 };
  const bubble = asking && holder ? (holder.id === youId ? value.trim() : party.draft) : "";
  const answerText =
    reveal && question ? (reveal.answerText ?? (reveal.answer >= 0 ? question.options[reveal.answer] : null)) : null;
  const name = (player: PublicPlayer | undefined) => player?.name ?? "…";
  const youWon = over && winner?.id === youId;

  const status = over
    ? t("party.status.over")
    : state.phase === "countdown"
      ? t("party.status.countdown")
      : reveal
        ? popped?.id === youId
          ? t("party.status.poppedYou")
          : t("party.status.popped", { name: name(popped) })
        : yours
          ? t(open ? "party.status.you.open" : "party.status.you.pick")
          : me?.out
            ? t("party.status.out")
            : t("party.status.other", { name: name(holder) });

  return (
    <div className="relative flex min-h-dvh flex-col">
      {hot && yours && <div aria-hidden className="hot-edge no-print" />}

      <div className="no-print fixed inset-x-0 top-2 z-20 flex justify-center px-2">
        <div className="flex w-full max-w-[520px] items-start justify-between gap-2">
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">{t("hud.room")}</p>
            <p className="glow-lumen mt-1 font-display text-[32px] leading-none tracking-[0.08em] text-lumen">{code}</p>
          </div>
          <p className="pt-4 font-display text-xs leading-none tracking-[0.3em] whitespace-nowrap text-drift uppercase">
            {state.phase === "countdown" ? t("mode.party") : t("party.hud.question", { n: state.qIndex + 1 })}
          </p>
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2 text-right">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">
              {t("party.hud.afloat")}
            </p>
            <p className="glow-coral mt-1 font-display text-[32px] leading-none text-coral tabular-nums">
              {party.alive}/{state.players.length}
            </p>
          </div>
        </div>
      </div>

      <div
        className={cn(
          // Below the corner buttons on a narrow screen, beside them on a wide one.
          "relative z-10 mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-6 px-4 pt-[124px] sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:pt-[84px]",
          over ? "pb-12" : "pb-[176px]",
        )}
      >
        <div className="flex min-w-0 flex-col gap-3">
          {state.phase === "countdown" && (
            <div className="prompt-card animate-card px-5 py-5 sm:px-7 sm:py-6">
              <p className="font-display text-base leading-none tracking-[0.3em] text-coral uppercase">
                {t("party.settings", { lives: startLives, seconds: state.secondsPerQuestion })}
              </p>
              <p className="prompt-text mt-3 font-display text-[clamp(26px,4vw,36px)] leading-[1.05] text-foam">
                {t("party.ready")}
              </p>
              <p className="mt-3 truncate font-display text-base leading-none tracking-[0.14em] text-drift">
                <span aria-hidden>▼ </span>
                {state.decks.map((deck) => deck.name).join(" · ")}
                <span aria-hidden> ▼</span>
              </p>
            </div>
          )}

          {asking && question && (
            <div key={question.index} className="flex flex-col gap-3">
              <div className={cn("prompt-card animate-card px-5 py-4 sm:px-7 sm:py-5", yours && "shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-gold),0_0_22px_rgb(255_209_102/0.35)]")}>
                <p
                  data-testid="party-question"
                  data-type={question.type}
                  className="font-display text-base leading-none tracking-[0.3em] text-coral uppercase"
                >
                  {t("party.hud.question", { n: state.qIndex + 1 })}
                  <span className="text-drift"> · </span>
                  <span className={yours ? "text-gold" : "text-lumen"}>
                    {yours ? t("party.forYou") : t("party.for", { name: name(holder) })}
                  </span>
                </p>
                <h1
                  data-testid="party-prompt"
                  className="prompt-text mt-2.5 font-display text-[clamp(26px,4vw,36px)] leading-[1.05] text-foam"
                >
                  {question.prompt}
                </h1>
                <p className="mt-2.5 font-display text-base leading-none tracking-[0.14em] text-drift">
                  <span aria-hidden>▼ </span>
                  {t("party.sub")}
                  <span aria-hidden className="max-sm:hidden"> ▼</span>
                </p>
              </div>
              {!open && (
                <ol className={cn("grid gap-2", question.options.length > 2 ? "sm:grid-cols-2" : "grid-cols-2")}>
                  {question.options.map((option, index) => (
                    <li key={index}>
                      <button
                        type="button"
                        disabled={!picking || pending}
                        data-testid={`party-option-${index}`}
                        onClick={() => void send({ choice: index })}
                        className={cn(
                          "flex h-full min-h-12 w-full items-center gap-3 border-2 border-line bg-[rgb(11_21_38/0.92)] px-3 py-2 text-left outline-none transition-[background-color,border-color,box-shadow,transform] duration-150",
                          picking &&
                            "cursor-pointer hover:border-gold hover:shadow-[0_0_14px_rgb(255_209_102/0.3)] focus-visible:border-gold focus-visible:shadow-[0_0_14px_rgb(255_209_102/0.3)] active:translate-y-px",
                        )}
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center bg-shallow font-display text-xl leading-none text-lumen shadow-[0_0_0_1px_var(--color-line)]">
                          {LETTERS[index]}
                        </span>
                        <span className="min-w-0 flex-1 font-display text-xl leading-[1.05] break-words text-foam">
                          {option}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {reveal && question && (
            <section
              key={`pop${question.index}`}
              aria-live="polite"
              data-testid="party-pop"
              className="panel animate-sink flex flex-col gap-2 px-5 py-4"
            >
              <p className="font-display text-base leading-none tracking-[0.3em] text-coral uppercase">
                {t("party.pop.title")}
                <span className="text-drift"> · </span>
                <span className="text-foam">
                  {popped?.id === youId
                    ? t(party.popped?.out ? "party.pop.outYou" : "party.pop.lifeYou")
                    : t(party.popped?.out ? "party.pop.out" : "party.pop.life", { name: name(popped) })}
                </span>
              </p>
              <h1 className="font-display text-xl leading-snug text-drift">{question.prompt}</h1>
              {answerText !== null && (
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-lg tracking-[0.22em] text-kelp uppercase">{t("reveal.answer")}</span>
                  <span data-testid="party-answer" className="font-display text-3xl leading-none text-foam">
                    {answerText}
                  </span>
                </p>
              )}
              {reveal.explanation !== "" && (
                <p className="line-clamp-2 font-display text-lg leading-snug text-foam/85">{reveal.explanation}</p>
              )}
              {popped?.id === youId && open && (state.you?.text ?? "") !== "" && explanationsOffered(state.generator) && (
                <WhyButton code={code} token={token} index={question.index} />
              )}
            </section>
          )}

          {over && (
            <section className="flex flex-col items-center gap-3 pt-2 text-center">
              <h1
                data-testid="party-win"
                className={cn(
                  "animate-pop font-display text-6xl leading-none tracking-[0.1em] uppercase max-sm:text-5xl",
                  youWon ? "glitch glitch-sm" : "glow-gold text-gold",
                )}
              >
                {youWon ? t("end.youWin") : t("end.wins", { name: name(winner) })}
              </h1>
              <p className="font-display text-xl leading-none tracking-[0.3em] text-drift uppercase">
                {t("party.win.sub")}
                {winner && (
                  <>
                    <span> · </span>
                    <span className="text-lumen">{t("party.win.rights", { n: winner.score })}</span>
                  </>
                )}
              </p>
              <div className="mt-2 grid w-full max-w-[560px] gap-4 px-1.5 sm:grid-cols-2">
                <Link
                  href={`/room/${code}/review`}
                  className={cn(buttonVariants({ variant: "gold", size: "lg" }), "h-14 w-full text-xl")}
                >
                  <BookOpenCheckIcon aria-hidden />
                  {t("end.review")}
                </Link>
                {state.nextCode ? (
                  <Button
                    size="lg"
                    disabled={leaving}
                    className="h-14 w-full text-xl"
                    onClick={() => void joinNext(state.nextCode!)}
                  >
                    {t("end.joinNext")}
                  </Button>
                ) : state.you?.isHost ? (
                  <Button size="lg" disabled={leaving} className="h-14 w-full text-xl" onClick={() => void rematch()}>
                    <RotateCwIcon aria-hidden />
                    {t("party.again")}
                  </Button>
                ) : (
                  <Link
                    href="/party"
                    className={cn(buttonVariants({ variant: "default", size: "lg" }), "h-14 w-full text-xl")}
                  >
                    {t("party.public")}
                  </Link>
                )}
              </div>
            </section>
          )}

          <div className="relative mx-auto aspect-[10/9] w-full max-w-[720px] sm:aspect-[16/9] sm:max-h-[min(44vh,400px)] sm:min-h-[270px]">
            <div
              className="pointer-events-none absolute z-[2] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-[left,top] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
              style={{ left: `${lantern.x}%`, top: `${lantern.y}%` }}
            >
              {bubble !== "" && (
                <span
                  data-testid="party-draft"
                  className="absolute bottom-full mb-1 max-w-[220px] truncate border border-gold/50 bg-abyss/90 px-2 py-0.5 font-display text-lg leading-tight whitespace-nowrap text-foam"
                >
                  {bubble}
                </span>
              )}
              <span className="relative">
                <Lantern hot={hot} lit={!reveal} />
                {reveal && <Burst key={`burst${state.qIndex}`} />}
              </span>
            </div>
            <ul data-testid="player-list" className="static">
              {state.players.map((player, index) => {
                const seat = seats.get(player.id) ?? { x: 50, y: 50 };
                const isYou = player.id === youId;
                const holding = asking && player.id === holder?.id;
                const hit = reveal !== null && player.id === popped?.id;
                return (
                  <li
                    key={player.id}
                    data-testid="seat"
                    data-player={player.name}
                    data-lives={player.lives ?? 0}
                    data-out={player.out}
                    data-holder={holding}
                    className={cn(
                      "absolute -ml-[38px] flex w-[76px] -translate-y-1/2 flex-col items-center text-center transition-opacity duration-500",
                      player.out ? "opacity-35 grayscale" : !player.connected && "opacity-55",
                      hit && "animate-shake",
                    )}
                    style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                  >
                    <Sprite
                      id={player.avatar}
                      size={40}
                      className={cn(
                        "relative z-[1]",
                        !player.out && "animate-bob",
                        holding
                          ? "drop-shadow-[0_0_10px_rgb(255_209_102/0.9)]"
                          : isYou && "drop-shadow-[0_0_8px_rgb(255_93_143/0.7)]",
                      )}
                      style={{ animationDelay: `${(index % 5) * -0.6}s` }}
                      title={t(`avatar.${player.avatar}`)}
                    />
                    <Rock wide={false} />
                    <span
                      className={cn(
                        "mt-1 max-w-full truncate font-display text-base leading-none tracking-[0.12em] uppercase",
                        holding ? "text-gold" : isYou ? "text-coral" : "text-foam",
                      )}
                    >
                      {player.name}
                    </span>
                    <span className="mt-1">
                      <Hearts lives={player.lives ?? 0} of={startLives} size={12} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <aside className="flex flex-col gap-6 px-1 lg:pt-1">
          <Chat code={code} token={token} state={state} apply={apply} />
        </aside>
      </div>

      {!over && (
        <div className="dock-wash no-print fixed inset-x-0 bottom-0 z-20 px-3 pt-10 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <form
            className="mx-auto flex w-full max-w-[640px] flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (value.trim() !== "") void send({ text: value.trim() });
            }}
          >
            <div key={missed ? `${missed.qIndex}-${missed.text}` : "calm"} className={cn("flex items-start gap-3", missed && yours && "animate-shake")}>
              <div
                aria-label={t("party.lives", { n: me?.lives ?? 0 })}
                className={cn(
                  "flex size-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full bg-[#0b1526] shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-line)]",
                  yours && "shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-gold),0_0_14px_rgb(255_209_102/0.4)]",
                )}
              >
                <Heart full={(me?.lives ?? 0) > 0} size={16} />
                <span className="font-display text-lg leading-none text-foam tabular-nums">{me?.lives ?? 0}</span>
              </div>
              {yours && open ? (
                <>
                  <input
                    ref={input}
                    data-testid="party-input"
                    aria-label={t("q.type.label")}
                    placeholder={t("q.type.placeholder")}
                    value={value}
                    maxLength={MAX_ANSWER_CHARS}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="send"
                    onChange={(event) => setTyped({ qIndex, text: event.target.value })}
                    className={cn(
                      "h-[46px] w-full min-w-0 flex-1 border-2 bg-[#0b1526] px-3.5 font-display text-[26px] leading-none tracking-[0.02em] text-foam caret-coral outline-none transition-[border-color,box-shadow] placeholder:text-drift/55",
                      hot ? "border-coral shadow-[0_0_16px_rgb(255_93_143/0.35)]" : "border-gold/70 focus-visible:border-gold",
                    )}
                  />
                  <button
                    type="submit"
                    data-testid="party-send"
                    disabled={pending || value.trim() === ""}
                    className="h-[46px] shrink-0 cursor-pointer bg-coral px-4 font-display text-xl leading-none tracking-[0.2em] text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_3px_0_2px_#7d1d3c,0_0_16px_rgb(255_93_143/0.45)] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
                  >
                    {t("party.send")}
                  </button>
                </>
              ) : (
                <p
                  className={cn(
                    "flex h-[46px] min-w-0 flex-1 items-center overflow-hidden border-2 bg-[#0b1526] px-3.5 font-display text-xl leading-none tracking-[0.06em] whitespace-nowrap max-sm:text-lg",
                    yours ? "border-gold/70 text-gold" : reveal ? "border-coral/60 text-coral" : "border-line text-drift",
                  )}
                >
                  {yours ? (
                    <>
                      {t("q.pick")}
                      <span className="max-sm:hidden">&nbsp;· {t("q.keys", { n: optionCount })}</span>
                    </>
                  ) : reveal ? (
                    t("party.pop.next", { s: seconds ?? "" })
                  ) : state.phase === "countdown" ? (
                    <>
                      {t("countdown.pill", { s: "" })}
                      <span className="text-lumen tabular-nums">{Math.max(0, (seconds ?? 4) - 1) || t("countdown.go")}</span>
                    </>
                  ) : (
                    t("party.placeholder", { name: name(holder) })
                  )}
                </p>
              )}
            </div>
            <div className="flex min-h-7 flex-wrap items-center gap-x-4 gap-y-1 pl-[58px] font-display text-lg leading-none">
              <span
                data-testid="party-status"
                data-yours={yours}
                data-phase={state.phase}
                className={cn(
                  "tracking-[0.06em]",
                  yours ? "text-gold" : reveal ? "text-coral" : "text-drift",
                )}
              >
                <span aria-hidden>► </span>
                {missed && yours ? (
                  <span className={missed.verdict === "close" ? "text-gold" : "text-ember"}>
                    “{missed.text}”: {t(missed.verdict === "close" ? "party.warm" : "party.miss")}
                  </span>
                ) : (
                  status
                )}
              </span>
              {yours && state.you?.hint && (
                <span className="text-drift">
                  {t("q.type.hint")}{" "}
                  <span data-testid="party-hint" className="tracking-[0.2em] text-lumen">
                    {state.you.hint}
                  </span>
                </span>
              )}
              {yours && (
                <button
                  type="button"
                  data-testid="party-swap"
                  disabled={pending}
                  title={t("party.swap.cost")}
                  className="ghost-button ml-auto px-2.5 py-1 text-base"
                  onClick={() => void send({ pass: true })}
                >
                  {t("party.swap")} <span aria-hidden>▸</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
