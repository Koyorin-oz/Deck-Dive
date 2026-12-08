"use client";

import { useState } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sfx } from "@/lib/client/sound";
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

function Run({ items }: { items: ReviewItem[] }) {
  const { t } = useI18n();
  const [cards, setCards] = useState(() => deal(items));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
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
            setRight(0);
          }}
        >
          {t("practice.again")}
        </Button>
      </div>
    );
  }

  const { item, order } = cards[at];
  const answered = picked !== null;

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogDescription className="font-display text-xl tracking-[0.14em] text-drift uppercase">
          {t("practice.title")} · {t("practice.progress", { n: at + 1, total: cards.length })}
        </DialogDescription>
        <DialogTitle className="pr-8 leading-[1.1]">{item.prompt}</DialogTitle>
      </DialogHeader>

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
