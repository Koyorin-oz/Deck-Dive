"use client";

import { useRef, useState } from "react";
import { FileUpIcon, PresentationIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_DECKS } from "@/lib/game/constants";
import type { DeckText } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cleanDeckName, deckStats, parsePptx, PptxError } from "@/lib/pptx/extract";
import { cn } from "@/lib/utils";

const MAX_FILE_MB = 300;

export interface LoadedDeck {
  deck: DeckText;
  slides: number;
  words: number;
}

interface DeckDropzoneProps {
  decks: LoadedDeck[];
  onChange: (update: (decks: LoadedDeck[]) => LoadedDeck[]) => void;
  disabled?: boolean;
}

export function DeckDropzone({ decks, onChange, disabled }: DeckDropzoneProps) {
  const { t, n } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(0);
  const full = decks.length >= MAX_DECKS;

  async function addFiles(files: File[]) {
    const taken = new Set(decks.map((d) => d.deck.name.toLowerCase()));
    let room = MAX_DECKS - decks.length;
    for (const file of files) {
      if (!/\.pptx$/i.test(file.name)) {
        toast.error(t("drop.error.type", { name: file.name }));
        continue;
      }
      if (room <= 0) {
        toast.error(t("drop.error.max", { max: MAX_DECKS }));
        break;
      }
      if (taken.has(cleanDeckName(file.name).toLowerCase())) {
        toast.error(t("drop.error.duplicate", { name: file.name }));
        continue;
      }
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        toast.error(t("drop.error.too_big", { name: file.name, mb: MAX_FILE_MB }));
        continue;
      }
      setReading((count) => count + 1);
      try {
        // Parsed here, in the browser: the file itself is never uploaded.
        const deck = parsePptx(file.name, new Uint8Array(await file.arrayBuffer()));
        taken.add(deck.name.toLowerCase());
        room--;
        onChange((current) =>
          current.length >= MAX_DECKS ? current : [...current, { deck, ...deckStats(deck) }],
        );
      } catch (error) {
        const code = error instanceof PptxError ? error.code : "not_pptx";
        toast.error(t(`drop.error.${code}`, { name: file.name }));
      } finally {
        setReading((count) => count - 1);
      }
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={disabled || full}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && !full) void addFiles([...event.dataTransfer.files]);
        }}
        className={cn(
          "px-corners flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 bg-abyss/60 px-4 py-6 text-center transition-[box-shadow,background-color] outline-none",
          "shadow-[inset_0_0_0_2px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-lumen)] focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)]",
          "disabled:cursor-default disabled:opacity-60 disabled:hover:shadow-[inset_0_0_0_2px_var(--color-line)]",
          dragging && "bg-shallow shadow-[inset_0_0_0_3px_var(--color-lumen)]",
        )}
      >
        <FileUpIcon className={cn("size-8 text-lumen", reading > 0 && "animate-blink")} />
        <span className="font-display text-2xl tracking-wide text-foam">
          {reading > 0 ? t("drop.reading") : full ? t("drop.full", { max: MAX_DECKS }) : t("drop.title")}
        </span>
        {!full && reading === 0 && (
          <span className="font-display text-lg text-drift">{t("drop.hint", { max: MAX_DECKS })}</span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        hidden
        data-testid="deck-input"
        onChange={(event) => {
          void addFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />

      {decks.length > 0 && (
        <ul className="flex flex-col gap-2">
          {decks.map((item) => (
            <li
              key={item.deck.name}
              className="px-corners animate-sink flex items-center gap-3 bg-shallow/80 py-2 pr-2 pl-3"
            >
              <PresentationIcon className="size-5 shrink-0 text-gold" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl leading-tight text-foam">{item.deck.name}</p>
                <p className="font-display text-base leading-tight text-drift">
                  {t("deck.meta", { slides: n(item.slides), words: n(item.words) })}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                aria-label={t("deck.remove", { name: item.deck.name })}
                onClick={() => onChange((current) => current.filter((d) => d.deck.name !== item.deck.name))}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm leading-relaxed text-drift">{t("drop.privacy")}</p>
    </div>
  );
}
