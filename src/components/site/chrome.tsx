"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MenuIcon, UserIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { CountBadge } from "@/components/friends/friend-avatar";
import { FriendsWatcher } from "@/components/friends/friends-watcher";
import { Sprite } from "@/components/sea/sprite";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccount } from "@/hooks/use-account";
import { useInbox } from "@/hooks/use-inbox";
import { useProfile } from "@/hooks/use-profile";
import { useLocalStore } from "@/lib/client/local-store";
import { soundStore } from "@/lib/client/prefs";
import { badgeCount } from "@/lib/game/friends";
import type { AvatarId } from "@/lib/game/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

export const REPO_URL = "https://github.com/Koyorin-oz/Deck-Dive";

/** The GitHub mark: lucide no longer ships brand icons. */
function GitHubMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** Tells the create page, when it is already open, which questions the visitor asked for. */
export const SOURCE_EVENT = "deckdive:source";

const TILES: { href: string; title: MessageKey; sub: MessageKey; creature: AvatarId; source?: "decks" | "starters" }[] = [
  { href: "/", title: "menu.home", sub: "menu.home.sub", creature: "turtle" },
  { href: "/new", title: "menu.new", sub: "menu.new.sub", creature: "angler", source: "decks" },
  { href: "/new#starters", title: "menu.starters", sub: "menu.starters.sub", creature: "star", source: "starters" },
  { href: "/party", title: "menu.join", sub: "menu.join.sub", creature: "jelly" },
  { href: "/daily", title: "daily.menu", sub: "daily.menu.sub", creature: "squid" },
  { href: "/pro", title: "menu.pro", sub: "menu.pro.sub", creature: "octo" },
];

const FRIENDS_TILE = { href: "/friends", title: "menu.friends", sub: "menu.friends.sub", creature: "crab" } as const;

/** The buttons in the corners of every screen: the menu on the left, sound and language on the right. */
export function Chrome() {
  const { locale, setLocale, t } = useI18n();
  const muted = useLocalStore(soundStore) === false;
  const [open, setOpen] = useState(false);
  const me = useAccount();
  const account = me?.account;
  const profile = useProfile();
  const accountHref = account ? "/account" : "/login";
  const inbox = useInbox();
  const badge = account && inbox ? badgeCount(inbox.unread, inbox.requests) : null;

  // A first visit on a new device: start from the name the account already has, once,
  // so clearing the field to type another name does not bring it back.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !profile.ready || !account) return;
    prefilled.current = true;
    if (profile.name === "" && account.name) profile.setName(account.name);
  }, [profile, account]);

  const tile = "ghost-button flex-col !items-start !gap-1 px-3 py-3 text-left !tracking-[0.1em]";

  return (
    <>
      <FriendsWatcher enabled={Boolean(account)} />
      <div className="chrome no-print fixed left-3 z-30 sm:left-4">
        <button type="button" aria-label={t("menu.open")} className="chip-button size-11" onClick={() => setOpen(true)}>
          <MenuIcon className="size-5" />
        </button>
      </div>
      <div className="chrome no-print fixed right-3 z-30 flex flex-col gap-2 sm:right-4">
        {me?.required && (
          <Link
            href={accountHref}
            aria-label={
              t(account ? "nav.account" : "nav.signin") + (badge ? ` · ${t("nav.unread", { n: badge })}` : "")
            }
            title={account ? account.email : t("nav.signin")}
            data-testid="account-chip"
            className="chip-button relative h-8 w-10"
          >
            <UserIcon className={account ? "size-4 text-lumen" : "size-4"} />
            {account?.plan === "pro" && !badge && <span aria-hidden className="absolute -top-1 -right-1 size-2.5 bg-gold" />}
            {badge && (
              <CountBadge
                value={badge}
                data-testid="unread-badge"
                className="absolute -top-2 -right-2 shadow-[0_0_0_2px_var(--color-abyss)]"
              />
            )}
          </Link>
        )}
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

      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("nav.repo")}
        title={t("nav.repo")}
        data-testid="repo-link"
        className="repo-link chip-button no-print fixed right-3 bottom-3 z-30 h-9 gap-2 px-3 font-display text-base leading-none tracking-[0.14em] uppercase sm:right-4 sm:bottom-4"
      >
        <GitHubMark className="size-4" />
        <span className="max-sm:hidden">{t("nav.repo.short")}</span>
      </a>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("common.close")} className="gap-5 sm:max-w-md">
          <div className="flex flex-col gap-1">
            <DialogTitle className="pane-title pr-8 text-xl">{t("menu.title")}</DialogTitle>
            <DialogDescription className="sr-only">DeckDive</DialogDescription>
          </div>
          <nav className="grid min-w-0 grid-cols-2 gap-3">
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
            {me?.required && (
              <Link
                href={FRIENDS_TILE.href}
                data-testid="menu-friends"
                className={`${tile} relative col-span-2`}
                onClick={() => setOpen(false)}
              >
                <Sprite id={FRIENDS_TILE.creature} size={28} />
                <span className="font-display text-xl leading-none text-foam">{t(FRIENDS_TILE.title)}</span>
                <span className="font-display text-base leading-tight tracking-normal text-drift normal-case">
                  {t(FRIENDS_TILE.sub)}
                </span>
                {badge && <CountBadge value={badge} className="absolute top-3 right-3" />}
              </Link>
            )}
          </nav>
          <div className="flex min-w-0 flex-col gap-2">
            {me?.required && (
              <Link href={accountHref} className="ghost-button min-w-0 justify-between gap-3 px-3 py-2 text-lg" onClick={() => setOpen(false)}>
                <span>{t(account ? "menu.account" : "nav.signin")}</span>
                <span className="min-w-0 truncate text-lumen normal-case">
                  {account ? account.email : t("menu.signin.sub")}
                </span>
              </Link>
            )}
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
    </>
  );
}
