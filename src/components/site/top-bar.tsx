"use client";

import Link from "next/link";
import { Volume2Icon, VolumeXIcon } from "lucide-react";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { useLocalStore } from "@/lib/client/local-store";
import { soundStore } from "@/lib/client/prefs";
import { useI18n } from "@/lib/i18n/provider";

export function TopBar() {
  const { locale, setLocale, t } = useI18n();
  const muted = useLocalStore(soundStore) === false;

  return (
    <header className="no-print relative z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <Link
        href="/"
        className="group flex items-center gap-2 font-display text-2xl tracking-[0.28em] text-foam outline-none focus-visible:text-lumen"
      >
        <Sprite id="angler" size={28} className="transition-transform group-hover:-translate-y-0.5" />
        <span className="glow-lumen">DECKDIVE</span>
      </Link>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label={t("nav.lang")}
          title={t("nav.lang")}
          onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
        >
          {locale === "fr" ? "FR" : "EN"}
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={muted ? t("nav.sound.off") : t("nav.sound.on")}
          title={muted ? t("nav.sound.off") : t("nav.sound.on")}
          aria-pressed={!muted}
          onClick={() => soundStore.set(muted ? null : false)}
        >
          {muted ? <VolumeXIcon /> : <Volume2Icon />}
        </Button>
      </div>
    </header>
  );
}
