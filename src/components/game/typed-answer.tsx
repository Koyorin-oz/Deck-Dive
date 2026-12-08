"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CornerDownLeftIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
}

/**
 * The answer box of an open question: type, press Enter, and know at once.
 * A miss can be retried until the tries run out; the server does the judging.
 */
export function TypedAnswer({ code, token, state, apply }: TypedAnswerProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [miss, setMiss] = useState<{ verdict: Verdict; text: string } | null>(null);

  const you = state.you;
  const reveal = state.reveal;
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
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (typed !== "") void send({ text: typed });
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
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
              "px-corners h-16 w-full min-w-0 bg-abyss/80 pr-14 pl-5 font-display text-3xl tracking-wide text-foam outline-none placeholder:text-drift/55 sm:text-4xl",
              "shadow-[inset_0_0_0_2px_var(--color-line)] transition-shadow focus-visible:shadow-[inset_0_0_0_3px_var(--color-lumen)]",
              locked && right && "bg-kelp/15 shadow-[inset_0_0_0_3px_var(--color-kelp)]",
              locked && !right && "bg-coral/10 shadow-[inset_0_0_0_3px_var(--color-coral)]",
              locked && !right && shown !== "" && "line-through decoration-coral decoration-2",
              !locked && miss && "animate-shake",
            )}
            // Replays the shake on every miss.
            key={`${state.qIndex}-${attempts}`}
          />
          {locked && (
            <span
              className={cn(
                "px-corners absolute top-1/2 right-3 flex size-9 -translate-y-1/2 items-center justify-center text-abyss",
                right ? "bg-kelp" : "bg-coral",
              )}
            >
              {right ? <CheckIcon className="size-5" /> : <XIcon className="size-5" />}
            </span>
          )}
        </div>
        {!locked && (
          <div className="flex gap-3">
            <Button
              type="submit"
              size="lg"
              data-testid="answer-submit"
              disabled={pending || typed === ""}
              className="h-16 flex-1 sm:flex-none"
            >
              {t("q.type.submit")}
              <CornerDownLeftIcon className="size-5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              data-testid="answer-pass"
              disabled={pending}
              className="h-16"
              onClick={() => void send({ pass: true })}
            >
              {t("q.type.pass")}
            </Button>
          </div>
        )}
      </div>

      {!reveal && (
        <div
          aria-live="polite"
          data-testid="answer-feedback"
          data-verdict={locked ? (right ? "correct" : "locked") : (miss?.verdict ?? "")}
          className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 font-display text-xl"
        >
          {locked ? (
            <span className={right ? "text-kelp" : "text-coral"}>{t(right ? "q.type.right" : "q.type.out")}</span>
          ) : miss ? (
            <>
              <span className={miss.verdict === "close" ? "text-gold" : "text-coral"}>
                <span className="mr-2 text-foam/70">« {miss.text} »</span>
                {t(miss.verdict === "close" ? "q.type.close" : "q.type.wrong")}{" "}
                {t(left === 1 ? "q.type.last" : "q.type.left", { n: left })}
              </span>
              {you?.hint && (
                <span className="text-drift">
                  {t("q.type.hint")}{" "}
                  <span data-testid="answer-hint" className="tracking-[0.2em] text-lumen">
                    {you.hint}
                  </span>
                </span>
              )}
            </>
          ) : (
            <span className="hidden text-drift sm:inline">{t("q.type.enter")}</span>
          )}
          <span className="ml-auto flex items-center gap-1.5" aria-label={`${t("q.type.tries")} ${attempts}/${MAX_ATTEMPTS}`}>
            {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "size-3",
                  index >= attempts ? "bg-line" : locked && right && index === attempts - 1 ? "bg-kelp" : "bg-coral",
                )}
              />
            ))}
          </span>
        </div>
      )}
    </form>
  );
}
