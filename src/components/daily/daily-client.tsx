"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlayerFields } from "@/components/create/player-fields";
import { Sprite } from "@/components/sea/sprite";
import { ProBadge } from "@/components/account/account-client";
import { Notice } from "@/components/site/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAccount } from "@/hooks/use-account";
import { useDaily } from "@/hooks/use-daily";
import { useProfile } from "@/hooks/use-profile";
import { useScene } from "@/hooks/use-scene";
import { api, ApiError, credentialsStore, errorKey } from "@/lib/client/api";
import { dailyLogStore, dailyStreak, diverId, recordDaily, type DailyLog } from "@/lib/client/daily";
import { useLocalStore } from "@/lib/client/local-store";
import { sfx } from "@/lib/client/sound";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

const RULES: MessageKey[] = ["daily.rule.1", "daily.rule.2", "daily.rule.3", "daily.rule.4"];

/** Today's Daily Dive: the rules and the diver, or straight back to the dive already started. */
export function DailyClient() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const profile = useProfile();
  const daily = useDaily();
  const log = useLocalStore(dailyLogStore);
  const [pending, setPending] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const [refused, setRefused] = useState(false);
  const me = useAccount();
  const pro = me?.account?.plan === "pro";
  useScene({ waterline: "-45vh", depth: 0.16, reef: true });

  const entry = daily ? log?.[daily.today] : undefined;
  useEffect(() => {
    if (entry && credentialsStore(entry.code).get()) router.replace(`/room/${entry.code}`);
  }, [entry, router]);

  async function dive(day?: number) {
    const name = profile.name.trim();
    if (name === "") {
      setNameMissing(true);
      toast.error(t("create.needName"));
      document.getElementById("player-name")?.focus();
      return;
    }
    setPending(true);
    try {
      const seat = await api.daily({ host: { name, avatar: profile.avatar }, lang: locale, diver: diverId(), day });
      credentialsStore(seat.code).set({ playerId: seat.playerId, token: seat.token });
      recordDaily(seat.day, { code: seat.code });
      await api.start(seat.code, seat.token).catch(() => undefined);
      sfx.go();
      router.push(`/room/${seat.code}`);
    } catch (error) {
      if (error instanceof ApiError && error.code === "already_played" && day === undefined) setRefused(true);
      else toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  if (!daily || log === undefined || (entry && credentialsStore(entry.code).get())) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="squid" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{t("common.loading")}</p>
      </div>
    );
  }

  if (refused || entry) {
    return (
      <Notice
        creature="turtle"
        title={t("daily.played.title")}
        body={t("daily.played.body", { time: daily.left })}
      >
        <Link href="/" className={buttonVariants({ variant: "default" })}>
          {t("common.home")}
        </Link>
        {pro && <DailyArchive today={daily.today} log={log} pending={pending} onDive={(day) => void dive(day)} />}
      </Notice>
    );
  }

  const streak = dailyStreak(log, daily.today);

  return (
    <form
      className="mx-auto flex w-full max-w-[880px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6"
      onSubmit={(event) => {
        event.preventDefault();
        void dive();
      }}
    >
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="font-display text-xl leading-none tracking-[0.3em] text-lumen uppercase">{t("daily.tag")}</p>
        <h1 data-testid="daily-title" className="glitch glitch-sm text-6xl tracking-[0.08em] uppercase max-sm:text-5xl">
          {t("daily.title", { n: daily.today })}
        </h1>
        <p className="font-display text-lg tracking-[0.14em] text-drift uppercase">
          {t("daily.nextLabel")} <span className="tabular-nums">{daily.left}</span>
          {streak > 0 && <span className="text-gold"> · {t("daily.streak", { n: streak })}</span>}
        </p>
      </header>
      <div className="grid items-start gap-7 md:grid-cols-[minmax(0,1fr)_340px]">
        <section className="panel flex flex-col gap-4 p-5">
          <h2 className="pane-title">{t("create.step.you")}</h2>
          <PlayerFields
            name={profile.name}
            avatar={profile.avatar}
            invalid={nameMissing && profile.name.trim() === ""}
            onName={(name) => {
              setNameMissing(false);
              profile.setName(name);
            }}
            onAvatar={profile.setAvatar}
          />
          <Button
            type="submit"
            variant="gold"
            size="lg"
            disabled={pending}
            data-testid="daily-go"
            className="mt-1 h-12 w-full text-xl"
          >
            ▼ {t("daily.go")} ▼
          </Button>
        </section>
        <section className="panel flex flex-col gap-3 p-5">
          <h2 className="pane-title">{t("home.how.title")}</h2>
          <ol className="flex flex-col gap-2 font-display text-lg leading-snug text-foam/90">
            {RULES.map((rule) => (
              <li key={rule} className="flex gap-2">
                <span className="text-coral">▸</span>
                {t(rule)}
              </li>
            ))}
          </ol>
        </section>
      </div>
      {pro && <DailyArchive today={daily.today} log={log} pending={pending} onDive={(day) => void dive(day)} />}
    </form>
  );
}

const ARCHIVE_DAYS = 30;

/** Pro: the past month of Daily Dives, to play the ones missed. */
function DailyArchive({
  today,
  log,
  pending,
  onDive,
}: {
  today: number;
  log: DailyLog | null;
  pending: boolean;
  onDive: (day: number) => void;
}) {
  const { t } = useI18n();
  const days = Array.from({ length: Math.min(ARCHIVE_DAYS, today - 1) }, (_, i) => today - 1 - i);
  if (days.length === 0) return null;
  const cell =
    "flex h-12 flex-col items-center justify-center border font-display text-lg leading-none outline-none transition-[border-color,background-color]";
  return (
    <section data-testid="daily-archive" className="panel flex basis-full flex-col gap-3 p-5 text-left">
      <h2 className="pane-title flex items-center gap-2">
        {t("daily.archive")} <ProBadge />
      </h2>
      <p className="font-display text-base leading-snug text-drift">{t("daily.archive.sub")}</p>
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
        {days.map((day) => {
          const done = log?.[day];
          return done ? (
            <Link key={day} href={`/room/${done.code}`} className={`${cell} border-gold/60 text-gold hover:border-gold`}>
              #{day}
              <span className="text-sm text-drift">{done.depth !== undefined ? `-${done.depth} m` : "…"}</span>
            </Link>
          ) : (
            <button
              key={day}
              type="button"
              disabled={pending}
              onClick={() => onDive(day)}
              className={`${cell} cursor-pointer border-line text-foam hover:border-lumen focus-visible:border-lumen disabled:opacity-50`}
            >
              #{day}
            </button>
          );
        })}
      </div>
    </section>
  );
}
