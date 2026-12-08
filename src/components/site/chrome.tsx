"use client";

import { useState } from "react";
import Link from "next/link";
import { MenuIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { JoinDialog } from "@/components/home/join-dialog";
import { Sprite } from "@/components/sea/sprite";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLocalStore } from "@/lib/client/local-store";
import { soundStore } from "@/lib/client/prefs";
import type { AvatarId } from "@/lib/game/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

/** Tells the create page, when it is already open, which questions the visitor asked for. */
export const SOURCE_EVENT = "deckdive:source";

const TILES: { href: string; title: MessageKey; sub: MessageKey; creature: AvatarId; source?: "decks" | "starters" }[] = [
  { href: "/", title: "menu.home", sub: "menu.home.sub", creature: "turtle" },
  { href: "/new", title: "menu.new", sub: "menu.new.sub", creature: "angler", source: "decks" },
  { href: "/new#starters", title: "menu.starters", sub: "menu.starters.sub", creature: "star", source: "starters" },
];

/** The buttons in the corners of every screen: the menu on the left, sound and language on the right. */
export function Chrome() {
  const { locale, setLocale, t } = useI18n();
  const muted = useLocalStore(soundStore) === false;
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const tile = "ghost-button flex-col !items-start !gap-1 px-3 py-3 text-left !tracking-[0.1em]";

  return (
    <>
      <div className="chrome no-print fixed left-3 z-30 sm:left-4">
        <button type="button" aria-label={t("menu.open")} className="chip-button size-11" onClick={() => setOpen(true)}>
          <MenuIcon className="size-5" />
        </button>
      </div>
      <div className="chrome no-print fixed right-3 z-30 flex flex-col gap-2 sm:right-4">
        <button
          type="button"
          aria-label={muted ? t("nav.sound.off") : t("nav.sound.on")}
          title={muted ? t("nav.sound.off") : t("nav.sound.on")}
          aria-pressed={!muted}
          className="chip-button h-8 w-10"
          onClick={() => soundStore.set(muted ? null : false)}
        >
          {muted ? <VolumeXIcon className="size-4" /> : <Volume2Icon className="size-4" />}
        </button>
        <button
          type="button"
          aria-label={t("nav.lang")}
          title={t("nav.lang")}
          className="chip-button h-8 w-10 font-display text-lg leading-none"
          onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
        >
          {locale === "fr" ? "FR" : "EN"}
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("common.close")} className="gap-5 sm:max-w-md">
          <div className="flex flex-col gap-1">
            <DialogTitle className="pane-title pr-8 text-xl">{t("menu.title")}</DialogTitle>
            <DialogDescription className="sr-only">DeckDive</DialogDescription>
          </div>
          <nav className="grid grid-cols-2 gap-3">
            {TILES.map((entry) => (
              <Link
                key={entry.href}
                href={entry.href}
                className={tile}
                onClick={() => {
                  setOpen(false);
                  if (entry.source) window.dispatchEvent(new CustomEvent(SOURCE_EVENT, { detail: entry.source }));
                }}
              >
                <Sprite id={entry.creature} size={28} />
                <span className="font-display text-xl leading-none text-foam">{t(entry.title)}</span>
                <span className="font-display text-base leading-tight tracking-normal text-drift normal-case">
                  {t(entry.sub)}
                </span>
              </Link>
            ))}
            <button
              type="button"
              className={tile}
              onClick={() => {
                setOpen(false);
                setJoining(true);
              }}
            >
              <Sprite id="jelly" size={28} />
              <span className="font-display text-xl leading-none text-foam">{t("menu.join")}</span>
              <span className="font-display text-base leading-tight tracking-normal text-drift normal-case">
                {t("menu.join.sub")}
              </span>
            </button>
          </nav>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className="ghost-button justify-between px-3 py-2 text-lg"
              onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
            >
              <span>{t("menu.lang")}</span>
              <span className="text-lumen">{locale === "fr" ? "Français" : "English"}</span>
            </button>
            <button
              type="button"
              className="ghost-button justify-between px-3 py-2 text-lg"
              onClick={() => soundStore.set(muted ? null : false)}
            >
              <span>{t("menu.sound")}</span>
              <span className={muted ? "text-coral" : "text-lumen"}>{t(muted ? "menu.off" : "menu.on")}</span>
            </button>
          </div>
          <p className="text-center font-display text-lg tracking-[0.2em] text-drift">{t("menu.footer")}</p>
        </DialogContent>
      </Dialog>
      <JoinDialog open={joining} onOpenChange={setJoining} />
    </>
  );
}
