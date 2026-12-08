"use client";

import { useState } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { sfx } from "@/lib/client/sound";
import { MAX_ANSWER_CHARS } from "@/lib/game/constants";
import { judge } from "@/lib/game/match";
import { shuffle } from "@/lib/game/pick";
import type { ReviewItem } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface Card {
  item: ReviewItem;
  /** Option indexes in the order shown: a new order each run, so position is no clue. */
  order: number[];
}

function deal(items: ReviewItem[]): Card[] {
  return shuffle(items).map((item) => ({
    item,
    order: item.type === "tf" ? item.options.map((_, i) => i) : shuffle(item.options.map((_, i) => i)),
  }));
}

/** A typed card: as many tries as it takes, or a look at the answer. */
function TypedCard({ item, onDone }: { item: ReviewItem; onDone: (right: boolean) => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState("");
  const [miss, setMiss] = useState<"close" | "wrong" | null>(null);
  const [result, setResult] = useState<"right" | "shown" | null>(null);

  function finish(right: boolean) {
    setResult(right ? "right" : "shown");
    if (right) sfx.correct();
    onDone(right);
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (result !== null || value.trim() === "") return;
        const { verdict } = judge(value, item.accept);
        if (verdict === "correct") {
          finish(true);
        } else {
          setMiss(verdict);
          sfx.wrong();
        }
      }}
    >
      <Input
        autoFocus
        data-testid="practice-input"
        aria-label={t("q.type.label")}
        placeholder={t("q.type.placeholder")}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setMiss(null);
        }}
        disabled={result !== null}
        maxLength={MAX_ANSWER_CHARS}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className={cn(
          "h-14 text-3xl disabled:opacity-100",
          result === "right" && "bg-kelp/15 shadow-[inset_0_0_0_3px_var(--color-kelp)]",
          result === "shown" && "bg-coral/10 shadow-[inset_0_0_0_3px_var(--color-coral)]",
        )}
      />
      {result === null ? (
        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" className={cn("min-h-7 flex-1 font-display text-xl", miss === "close" ? "text-gold" : "text-coral")}>
            {miss && t(miss === "close" ? "q.type.close" : "q.type.wrong")}
          </p>
          <Button type="button" variant="ghost" onClick={() => finish(false)}>
            {t("practice.show")}
          </Button>
          <Button type="submit" disabled={value.trim() === ""}>
            {t("practice.check")}
          </Button>
        </div>
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-3 font-display" aria-live="polite">
          <span className="text-xl tracking-[0.14em] text-kelp uppercase">{t("reveal.answer")}</span>
          <span className="text-3xl leading-tight text-foam">{item.accept[0]}</span>
        </p>
      )}
    </form>
  );
}

function Run({ items }: { items: ReviewItem[] }) {
  const { t } = useI18n();
  const [cards, setCards] = useState(() => deal(items));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [typedDone, setTypedDone] = useState(false);
  const [right, setRight] = useState(0);

  if (at >= cards.length) {
    const perfect = right === cards.length;
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <Sprite id={perfect ? "angler" : "crab"} size={72} className="animate-bob" />
        <DialogTitle>{t("practice.done.title")}</DialogTitle>
        <DialogDescription className="font-display text-2xl text-drift">
          {t("practice.done.body", { right, total: cards.length })}
          {perfect && ` ${t("practice.done.perfect")}`}
        </DialogDescription>
        <Button
          variant={perfect ? "outline" : "default"}
          onClick={() => {
            setCards(deal(items));
            setAt(0);
            setPicked(null);
            setTypedDone(false);
            setRight(0);
          }}
        >
          {t("practice.again")}
        </Button>
      </div>
    );
  }

  const { item, order } = cards[at];
  const answered = picked !== null || typedDone;

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogDescription className="font-display text-xl tracking-[0.14em] text-drift uppercase">
          {t("practice.title")} · {t("practice.progress", { n: at + 1, total: cards.length })}
        </DialogDescription>
        <DialogTitle className="pr-8 leading-[1.1]">{item.prompt}</DialogTitle>
      </DialogHeader>

      {item.type === "open" && (
        <TypedCard
          key={at}
          item={item}
          onDone={(ok) => {
            setTypedDone(true);
            if (ok) setRight((count) => count + 1);
          }}
        />
      )}

      {item.type !== "open" && (
        <ul className="flex flex-col gap-2">
          {order.map((index) => {
            const isRight = index === item.answer;
            const isPicked = index === picked;
            return (
              <li key={index}>
                <button
                  type="button"
                  disabled={answered}
                  onClick={() => {
                    setPicked(index);
                    if (isRight) {
                      setRight((count) => count + 1);
                      sfx.correct();
                    } else {
                      sfx.wrong();
                    }
                  }}
                  className={cn(
                    "px-corners flex w-full items-center gap-3 bg-abyss/60 px-4 py-3 text-left font-display text-xl leading-tight text-foam outline-none shadow-[inset_0_0_0_2px_var(--color-line)]",
                    !answered &&
                      "cursor-pointer hover:bg-shallow hover:shadow-[inset_0_0_0_2px_var(--color-lumen)] focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)]",
                    answered && isRight && "bg-kelp/15 shadow-[inset_0_0_0_3px_var(--color-kelp)]",
                    answered && isPicked && !isRight && "bg-coral/15 shadow-[inset_0_0_0_3px_var(--color-coral)]",
                    answered && !isRight && !isPicked && "opacity-45",
                  )}
                >
                  <span className="min-w-0 flex-1 break-words">{item.options[index]}</span>
                  {answered && isRight && <CheckIcon className="size-5 shrink-0 text-kelp" />}
                  {answered && isPicked && !isRight && <XIcon className="size-5 shrink-0 text-coral" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {answered && (
        <div className="animate-sink flex flex-col gap-3" aria-live="polite">
          {item.explanation !== "" && (
            <p className="border-l-2 border-lumen pl-4 text-sm leading-relaxed text-foam/90">{item.explanation}</p>
          )}
          <Button
            autoFocus
            className="self-end"
            onClick={() => {
              setPicked(null);
              setTypedDone(false);
              setAt((index) => index + 1);
            }}
          >
            {t(at + 1 >= cards.length ? "practice.finish" : "practice.next")}
          </Button>
        </div>
      )}
    </div>
  );
}

interface PracticeProps {
  items: ReviewItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Replays the questions you missed, without a timer, until they stick. */
export function Practice({ items, open, onOpenChange }: PracticeProps) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t("common.close")} className="sm:max-w-xl">
        {open && <Run items={items} />}
      </DialogContent>
    </Dialog>
  );
}
