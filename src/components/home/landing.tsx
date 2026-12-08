"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronsDownIcon } from "lucide-react";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDepthVar } from "@/hooks/use-depth";
import { normalizeRoomCode, ROOM_CODE_LENGTH } from "@/lib/game/constants";
import type { AvatarId } from "@/lib/game/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface Stop {
  depth: number;
  marker: MessageKey;
  rule: MessageKey;
  creature: AvatarId;
  zone?: boolean;
}

/** The rules, told as a descent: one per depth, each with a true fact about it. */
const STOPS: Stop[] = [
  { depth: 0, marker: "marker.surface", rule: "home.how.1", creature: "turtle" },
  { depth: 200, marker: "marker.200", rule: "home.how.2", creature: "fish" },
  { depth: 1000, marker: "marker.1000", rule: "home.how.3", creature: "jelly", zone: true },
  { depth: 3800, marker: "marker.3800", rule: "home.how.4", creature: "octo" },
  { depth: 6000, marker: "marker.6000", rule: "home.how.5", creature: "squid", zone: true },
  { depth: 10935, marker: "marker.10935", rule: "home.how.6", creature: "angler" },
];

function JoinForm() {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");
  const complete = code.length === ROOM_CODE_LENGTH;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (complete) router.push(`/room/${code}`);
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label={t("home.join.title")}
          name="code"
          value={code}
          placeholder={t("home.join.placeholder")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={ROOM_CODE_LENGTH}
          className="h-14 text-center text-4xl tracking-[0.35em] uppercase"
          onChange={(event) =>
            setCode(normalizeRoomCode(event.target.value))
          }
        />
        <Button type="submit" size="lg" disabled={!complete}>
          {t("home.join.cta")}
        </Button>
      </div>
      <p className="font-display text-lg text-drift">{t("home.join.hint")}</p>
    </form>
  );
}

export function Landing() {
  const { t, n } = useI18n();
  const [scrolled, setScrolled] = useState(0);
  useDepthVar(scrolled);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrolled(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex flex-col">
      <section className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-5xl flex-col items-center justify-center gap-8 px-4 pb-10 text-center sm:px-6">
        <div className="flex flex-col items-center gap-3">
          <Sprite id="angler" size={96} className="animate-bob drop-shadow-[0_0_18px_rgb(255_242_122/0.35)]" />
          <h1 className="glow-lumen font-display text-[clamp(3.5rem,15vw,9rem)] leading-[0.85] tracking-[0.14em] text-foam">
            DECKDIVE
          </h1>
          <p className="font-display text-2xl tracking-[0.42em] text-lumen uppercase sm:text-3xl">
            {t("brand.tagline")}
          </p>
          <p className="max-w-xl font-display text-xl leading-snug text-drift sm:text-2xl">{t("home.pitch")}</p>
        </div>

        <div className="grid w-full max-w-4xl gap-4 text-left md:grid-cols-2">
          <div className="panel flex flex-col gap-4 p-5 sm:p-6">
            <h2 className="font-display text-3xl tracking-wide text-foam">{t("home.join.title")}</h2>
            <JoinForm />
          </div>
          <div className="panel flex flex-col gap-4 p-5 sm:p-6">
            <h2 className="font-display text-3xl tracking-wide text-foam">{t("home.create.title")}</h2>
            <p className="font-display text-xl leading-snug text-drift">{t("home.create.body")}</p>
            <Link href="/new" className={cn(buttonVariants({ variant: "gold", size: "lg" }), "mt-auto w-full")}>
              {t("home.create.cta")}
            </Link>
          </div>
        </div>

        <a
          href="#how"
          className="flex flex-col items-center font-display text-xl tracking-[0.2em] text-drift uppercase outline-none hover:text-lumen focus-visible:text-lumen"
        >
          {t("home.how.title")}
          <ChevronsDownIcon className="animate-bob size-6" />
        </a>
      </section>

      <section id="how" className="mx-auto w-full max-w-3xl scroll-mt-6 px-4 pb-10 sm:px-6">
        <h2 className="fathom mb-10">{t("home.how.title")}</h2>
        <ol className="relative flex flex-col gap-16 sm:gap-24">
          {/* The dive line the rules hang from. */}
          <span
            aria-hidden
            className="absolute top-2 bottom-2 left-[27px] w-0.5 sm:left-[35px]"
            style={{
              background: "repeating-linear-gradient(180deg, var(--color-line) 0 8px, transparent 8px 14px)",
            }}
          />
          {STOPS.map((stop) => (
            <li key={stop.depth} className="relative flex gap-4 sm:gap-6">
              <div className="px-corners relative z-10 flex size-14 shrink-0 items-center justify-center bg-shallow shadow-[inset_0_0_0_2px_var(--color-line)] sm:size-[72px]">
                <Sprite id={stop.creature} size={40} className="animate-bob" />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5 pt-1">
                <p
                  className={cn(
                    "font-display text-lg tracking-[0.14em] uppercase",
                    stop.zone ? "glow-coral text-coral" : "text-lumen",
                  )}
                >
                  <span className="tabular-nums">{n(stop.depth)} m</span>
                  <span className="text-line"> ── </span>
                  <span className={stop.zone ? "" : "text-drift normal-case tracking-normal"}>{t(stop.marker)}</span>
                </p>
                <p className="font-display text-2xl leading-snug text-foam sm:text-3xl">{t(stop.rule)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-4 pt-10 pb-16 text-center sm:px-6">
        <Link href="/new" className={cn(buttonVariants({ variant: "gold", size: "lg" }), "w-full sm:w-auto")}>
          {t("home.create.cta")}
        </Link>
        <p className="font-display text-lg tracking-[0.2em] text-drift">{t("home.footer")}</p>
      </footer>
    </div>
  );
}
