"use client";

import Link from "next/link";
import { Sprite } from "@/components/sea/sprite";
import { useDaily } from "@/hooks/use-daily";
import { useScene } from "@/hooks/use-scene";
import { dailyLogStore } from "@/lib/client/daily";
import { useLocalStore } from "@/lib/client/local-store";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

const RULES: MessageKey[] = ["home.how.1", "home.how.2", "home.how.3", "home.how.4", "home.how.5", "home.how.6"];

/** One fixed screen: the title in the sky, the way in under the boat. */
export function Landing() {
  const { t, n } = useI18n();
  useScene({ waterline: "55vh", depth: 0 });
  const daily = useDaily();
  const log = useLocalStore(dailyLogStore);
  const today = daily ? log?.[daily.today] : undefined;
  const played = today?.rounds ? today : null;

  return (
    <div className="relative flex min-h-dvh flex-col">
      <header className="flex flex-col items-center gap-5 px-4 pt-[17vh] text-center max-sm:pt-[14vh]">
        <h1 className="glitch text-[clamp(58px,17vw,124px)]">DECKDIVE</h1>
        <p className="glow-lumen font-display text-[28px] leading-none tracking-[0.3em] text-lumen uppercase max-sm:text-2xl max-sm:tracking-[0.16em]">
          {t("brand.tagline")}
        </p>
        <p className="max-w-3xl font-display text-xl leading-snug tracking-[0.06em] text-[#5d7493]">{t("home.sub")}</p>
      </header>

      <div className="mt-auto bg-gradient-to-b from-transparent via-abyss/70 to-abyss/90 px-4 pt-10 pb-[max(5vh,2rem)]">
        <div className="mx-auto flex w-full max-w-[600px] flex-col gap-4">
          <details className="group relative font-display text-drift">
            <summary className="w-fit cursor-pointer list-none text-base tracking-[0.18em] uppercase outline-none hover:text-foam focus-visible:text-foam [&::-webkit-details-marker]:hidden">
              <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
              {t("home.how.title")}
            </summary>
            <ol className="panel absolute inset-x-0 bottom-full z-10 mb-3 flex flex-col gap-1.5 px-4 py-3 text-lg leading-snug text-foam/90">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-coral">▸</span>
                  {t(rule)}
                </li>
              ))}
            </ol>
          </details>

          <Link
            href="/daily"
            data-testid="home-daily"
            className="group relative mb-2 flex w-full max-w-[440px] cursor-pointer items-center gap-3 bg-shallow/95 px-3 py-4 text-left outline-none shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-gold),0_0_18px_rgb(255_209_102/0.25)] transition-shadow hover:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_0_18px_rgb(255_93_143/0.3)] focus-visible:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_0_18px_rgb(255_93_143/0.3)]"
          >
            <span className="absolute -top-2.5 left-3 bg-gold px-2 font-display text-sm leading-[18px] tracking-[0.18em] text-shallow uppercase">
              {t("daily.tag")}
            </span>
            <Sprite id="squid" size={30} className="animate-bob shrink-0" />
            <span className="font-display text-2xl leading-none tracking-[0.12em] whitespace-nowrap text-foam uppercase max-sm:text-xl">
              {daily ? t("daily.title", { n: daily.today }) : t("daily.menu")}
            </span>
            <span className="ml-auto flex min-w-0 flex-col items-end gap-1 text-right font-display text-base leading-none tracking-[0.04em] text-drift max-sm:hidden">
              {played ? (
                <>
                  <span className="whitespace-nowrap text-gold">{t("daily.done", { m: n(played.depth ?? 0) })}</span>
                  <span className="whitespace-nowrap tabular-nums">{t("daily.next", { time: daily?.left ?? "" })}</span>
                </>
              ) : (
                <span className="max-w-[130px]">{t("daily.sub")}</span>
              )}
            </span>
          </Link>

          <Link
            href="/party"
            data-testid="home-party"
            className="group relative flex w-full max-w-[440px] cursor-pointer items-center gap-3 bg-shallow/95 px-3 py-4 text-left outline-none shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-lumen),0_0_18px_rgb(77_227_255/0.25)] transition-shadow hover:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_0_18px_rgb(255_93_143/0.3)] focus-visible:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_0_18px_rgb(255_93_143/0.3)]"
          >
            <span className="absolute -top-2.5 left-3 bg-lumen px-2 font-display text-sm leading-[18px] tracking-[0.18em] text-shallow uppercase">
              {t("home.party.tag")}
            </span>
            <Sprite id="jelly" size={30} className="animate-bob shrink-0" />
            <span className="font-display text-2xl leading-none tracking-[0.16em] whitespace-nowrap text-foam uppercase max-sm:text-xl">
              {t("home.party.title")}
            </span>
            <span className="ml-auto flex items-center gap-1.5 max-sm:hidden font-display text-base leading-none tracking-[0.04em] whitespace-nowrap text-drift">
              <span className="size-1.5 bg-lumen" />
              {t("home.party.sub")}
            </span>
          </Link>

          <Link href="/new" className="ring-button animate-float mt-2 h-[66px] w-full text-[28px] whitespace-nowrap max-sm:gap-2 max-sm:text-xl max-sm:tracking-[0.08em]">
            <span aria-hidden>▼</span>
            {t("home.begin")}
            <span aria-hidden>▼</span>
          </Link>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="font-display text-base tracking-[0.2em] text-drift uppercase">{t("home.meta")}</span>
            <div className="flex flex-wrap gap-2">
              <Link href="/new#starters" className="ghost-button px-3 py-1.5 text-base">
                {t("home.ghost.starters")} <span aria-hidden>★</span>
              </Link>
              <Link href="/new" className="ghost-button px-3 py-1.5 text-base">
                {t("home.ghost.decks")} <span aria-hidden>▲</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
