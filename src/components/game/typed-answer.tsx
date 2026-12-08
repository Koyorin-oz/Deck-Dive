"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { api, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { MAX_ANSWER_CHARS, MAX_ATTEMPTS } from "@/lib/game/constants";
import type { PublicState, Verdict } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface TypedAnswerProps {
  code: string;
  token: string;
  state: PublicState;
  apply: (state: PublicState) => void;
  /** The round timer, drawn to the left of the box. */
  timer: React.ReactNode;
  /** The line that burns down under the box. */
  fuse: React.ReactNode;
  /** The last seconds: the dock turns pink. */
  burning: boolean;
  /** How many divers have answered, with a crowd. */
  waiting: string | null;
}

/**
 * The answer dock of an open question: type, press Enter, and know at once.
 * A miss can be retried until the tries run out; the server does the judging.
 */
export function TypedAnswer({ code, token, state, apply, timer, fuse, burning, waiting }: TypedAnswerProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [miss, setMiss] = useState<{ verdict: Verdict; text: string } | null>(null);

  const you = state.you;
  const attempts = you?.attempts ?? 0;
  const locked = (you?.locked ?? false) || state.phase !== "question";
  const right = you?.correct === true;
  const left = Math.max(0, MAX_ATTEMPTS - attempts);

  useEffect(() => {
    if (!locked) input.current?.focus({ preventScroll: true });
  }, [locked, attempts]);

  async function send(submission: { text: string } | { pass: true }) {
    if (locked || pending) return;
    setPending(true);
    try {
      const result = await api.answer(code, token, state.qIndex, submission);
      apply(result.state);
      if (result.verdict === "correct") {
        setMiss(null);
        sfx.correct();
      } else if ("text" in submission) {
        setMiss({ verdict: result.verdict, text: submission.text });
        setValue("");
        sfx.wrong();
      } else {
        setMiss(null);
      }
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(false);
    }
  }

  const shown = locked ? (you?.text ?? "") : value;
  const typed = value.trim();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (typed !== "") void send({ text: typed });
      }}
    >
      <div
        aria-live="polite"
        data-testid="answer-feedback"
        data-verdict={locked ? (right ? "correct" : "locked") : (miss?.verdict ?? "")}
        className="flex min-h-7 items-end justify-center text-center font-display text-xl leading-tight tracking-[0.04em]"
      >
        {locked ? (
          <span className={right ? "text-kelp" : "text-coral"}>{t(right ? "q.type.right" : "q.type.out")}</span>
        ) : miss ? (
          <span key={attempts} className={cn("animate-sink", miss.verdict === "close" ? "text-gold" : "text-ember")}>
            “{miss.text}”: {t(miss.verdict === "close" ? "q.type.warm" : "q.type.noEcho")}
            <span className="text-drift"> · {t(left === 1 ? "q.type.last" : "q.type.left", { n: left })}</span>
          </span>
        ) : (
          <span className="text-base text-drift/80 max-sm:hidden">{t("q.type.enter")}</span>
        )}
      </div>

      {/* Replays the jolt on every miss. */}
      <div key={attempts} className={cn("flex items-start gap-3", !locked && miss && "animate-shake")}>
        {timer}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative">
            <input
              ref={input}
              data-testid="answer-input"
              aria-label={t("q.type.label")}
              placeholder={locked ? "" : t("q.type.placeholder")}
              value={shown}
              onChange={(event) => setValue(event.target.value)}
              disabled={locked}
              maxLength={MAX_ANSWER_CHARS}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="send"
              className={cn(
                "h-[46px] w-full min-w-0 border-2 bg-[#0b1526] px-3.5 font-display text-[26px] leading-none tracking-[0.02em] text-foam caret-coral transition-[border-color,box-shadow] outline-none placeholder:text-drift/55",
                burning
                  ? "border-coral shadow-[0_0_16px_rgb(255_93_143/0.35)]"
                  : "border-line focus-visible:border-lumen/65",
                locked && "pr-12",
                locked && right && "border-kelp bg-kelp/10",
                locked && !right && "border-coral bg-coral/10",
                locked && !right && shown !== "" && "line-through decoration-coral decoration-2",
              )}
            />
            {locked && (
              <span
                className={cn(
                  "absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center text-abyss",
                  right ? "bg-kelp" : "bg-coral",
                )}
              >
                {right ? <CheckIcon className="size-5" /> : <XIcon className="size-5" />}
              </span>
            )}
          </div>
          {fuse}
        </div>
        {!locked && (
          <button
            type="submit"
            data-testid="answer-submit"
            disabled={pending || typed === ""}
            className={cn(
              "h-[46px] shrink-0 cursor-pointer bg-coral px-4 font-display text-xl leading-none tracking-[0.2em] text-abyss uppercase outline-none transition-[filter,transform] select-none",
              "shadow-[0_0_0_2px_var(--color-abyss),0_3px_0_2px_#7d1d3c,0_0_16px_rgb(255_93_143/0.45)]",
              "hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75",
            )}
          >
            {t("q.dive")}
          </button>
        )}
      </div>

      <div className="flex min-h-7 flex-wrap items-center gap-x-4 gap-y-1 pl-[70px] font-display text-lg leading-none">
        <span className="flex items-center gap-1.5" aria-label={`${t("q.type.tries")} ${attempts}/${MAX_ATTEMPTS}`}>
          {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
            <span
              key={index}
              className={cn(
                "size-2.5",
                index >= attempts
                  ? "bg-[#0b1526] shadow-[0_0_0_1px_var(--color-line)]"
                  : locked && right && index === attempts - 1
                    ? "bg-kelp"
                    : "bg-coral",
              )}
            />
          ))}
        </span>
        {!locked && you?.hint && (
          <span className="text-drift">
            {t("q.type.hint")}{" "}
            <span data-testid="answer-hint" className="tracking-[0.2em] text-lumen">
              {you.hint}
            </span>
          </span>
        )}
        <span className="ml-auto flex items-center gap-3">
          {waiting && <span className="text-base text-drift tabular-nums">{waiting}</span>}
          {!locked && (
            <button
              type="button"
              data-testid="answer-pass"
              disabled={pending}
              className="ghost-button px-2.5 py-1 text-base"
              onClick={() => void send({ pass: true })}
            >
              {t("q.type.pass")} <span aria-hidden>▸</span>
            </button>
          )}
        </span>
      </div>
    </form>
  );
}
