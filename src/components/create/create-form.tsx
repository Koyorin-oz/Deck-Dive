"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, SparklesIcon, WifiOffIcon } from "lucide-react";
import { toast } from "sonner";
import { DeckDropzone, type LoadedDeck } from "@/components/create/deck-dropzone";
import { Generating } from "@/components/create/generating";
import { PlayerFields } from "@/components/create/player-fields";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useProfile } from "@/hooks/use-profile";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import {
  DEFAULT_QUESTION_COUNT,
  DEFAULT_SECONDS,
  MAX_DECKS,
  MAX_TOTAL_CHARS,
  QUESTION_COUNTS,
  SECONDS_OPTIONS,
} from "@/lib/game/constants";
import { useI18n } from "@/lib/i18n/provider";
import { fitDecks } from "@/lib/pptx/fit";
import { STARTERS, type StarterId } from "@/lib/questions/starters/catalog";
import { cn } from "@/lib/utils";

type QuestionSource = "decks" | "starters";

const TAB =
  "px-corners inline-flex h-10 items-center justify-center px-4 font-display text-xl tracking-wide whitespace-nowrap outline-none transition-[background-color,color,box-shadow] duration-100 focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)]";

export function CreateForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const profile = useProfile();
  const [decks, setDecks] = useState<LoadedDeck[]>([]);
  const [starters, setStarters] = useState<StarterId[]>([]);
  const [source, setSource] = useState<QuestionSource>("decks");
  const [questionCount, setQuestionCount] = useState<number>(DEFAULT_QUESTION_COUNT);
  const [seconds, setSeconds] = useState<number>(DEFAULT_SECONDS);
  const [config, setConfig] = useState<{ ai: boolean; provider: string | null } | null>(null);
  const [pending, setPending] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .config()
      .then((value) => {
        if (!cancelled) setConfig(value);
      })
      .catch(() => {
        if (!cancelled) setConfig({ ai: false, provider: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(solo: boolean) {
    const name = profile.name.trim();
    if (name === "") {
      setNameMissing(true);
      toast.error(t("create.needName"));
      document.getElementById("player-name")?.focus();
      return;
    }
    if (source === "decks" ? decks.length === 0 : starters.length === 0) {
      toast.error(t(source === "decks" ? "create.needDeck" : "create.needStarter"));
      return;
    }
    setPending(true);
    try {
      const created = await api.create({
        host: { name, avatar: profile.avatar },
        questionCount,
        secondsPerQuestion: seconds,
        lang: locale,
        ...(source === "starters"
          ? { starters }
          : { decks: fitDecks(decks.map((d) => d.deck), Math.floor(MAX_TOTAL_CHARS * 0.95)) }),
      });
      credentialsStore(created.code).set({ playerId: created.playerId, token: created.token });
      // Solo skips the waiting room. If the start fails, the lobby is still there.
      if (solo) await api.start(created.code, created.token).catch(() => undefined);
      sfx.go();
      router.push(`/room/${created.code}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  return (
    <form
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-4 pb-16 sm:px-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(false);
      }}
    >
      <h1 className="glow-lumen font-display text-5xl tracking-[0.12em] text-foam uppercase sm:text-6xl">
        {t("create.title")}
      </h1>

      <section className="panel flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">{t("create.step.decks")}</h2>
        <div role="group" aria-label={t("create.source")} className="flex flex-wrap gap-2">
          {(["decks", "starters"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === id}
              data-testid={`source-${id}`}
              disabled={pending}
              onClick={() => setSource(id)}
              className={cn(
                TAB,
                source === id
                  ? "bg-lumen text-abyss"
                  : "cursor-pointer bg-abyss/70 text-drift shadow-[inset_0_0_0_2px_var(--color-line)] hover:text-foam",
              )}
            >
              {t(`create.tab.${id}`)}
            </button>
          ))}
        </div>

        {source === "starters" && (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed text-drift">{t("starters.hint", { max: MAX_DECKS })}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {STARTERS.map((starter) => {
                const selected = starters.includes(starter.id);
                return (
                  <li key={starter.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      data-testid={`starter-${starter.id}`}
                      disabled={pending}
                      onClick={() =>
                        setStarters((ids) =>
                          selected ? ids.filter((id) => id !== starter.id) : [...ids, starter.id],
                        )
                      }
                      className={cn(
                        "px-corners flex h-full w-full cursor-pointer items-center gap-4 px-4 py-3 text-left outline-none transition-[background-color,box-shadow] duration-100 focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)]",
                        selected
                          ? "bg-lumen/15 shadow-[inset_0_0_0_3px_var(--color-lumen)]"
                          : "bg-abyss/60 shadow-[inset_0_0_0_2px_var(--color-line)] hover:bg-shallow hover:shadow-[inset_0_0_0_2px_var(--color-lumen)]",
                      )}
                    >
                      <Sprite id={starter.mascot} size={48} className="shrink-0" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="font-display text-2xl leading-none text-foam">{starter.name[locale]}</span>
                        <span className="text-sm leading-snug text-drift">{starter.blurb[locale]}</span>
                        <span className="font-display text-lg leading-none text-gold">
                          {t("starters.count", { n: starter.count })}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "px-corners flex size-7 shrink-0 items-center justify-center",
                          selected ? "bg-lumen text-abyss" : "shadow-[inset_0_0_0_2px_var(--color-line)]",
                        )}
                      >
                        {selected && <CheckIcon className="size-4" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {source === "decks" && <DeckDropzone decks={decks} onChange={setDecks} disabled={pending} />}
        {source === "decks" && config && (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-drift">
            {config.ai ? (
              <SparklesIcon className="mt-0.5 size-4 shrink-0 text-gold" />
            ) : (
              <WifiOffIcon className="mt-0.5 size-4 shrink-0 text-gold" />
            )}
            <span>
              {config.ai ? t("create.ai.on", { provider: config.provider ?? "LLM API" }) : t("create.ai.off")}
            </span>
          </p>
        )}
      </section>

      <section className="panel flex flex-col gap-5 p-5 sm:p-6">
        <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">{t("create.step.settings")}</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label id="question-count">{t("create.questions")}</Label>
            <ToggleGroup
              aria-labelledby="question-count"
              value={[String(questionCount)]}
              onValueChange={(value) => {
                if (value[0]) setQuestionCount(Number(value[0]));
              }}
            >
              {QUESTION_COUNTS.map((count) => (
                <ToggleGroupItem key={count} value={String(count)}>
                  {count}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex flex-col gap-2">
            <Label id="question-seconds">{t("create.seconds")}</Label>
            <ToggleGroup
              aria-labelledby="question-seconds"
              value={[String(seconds)]}
              onValueChange={(value) => {
                if (value[0]) setSeconds(Number(value[0]));
              }}
            >
              {SECONDS_OPTIONS.map((option) => (
                <ToggleGroupItem key={option} value={String(option)}>
                  {t("create.secondsUnit", { n: option })}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      </section>

      <section className="panel flex flex-col gap-5 p-5 sm:p-6">
        <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">{t("create.step.you")}</h2>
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
      </section>

      <div className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Button type="submit" size="lg" disabled={pending} data-testid="create-room" className="w-full">
            {t("create.submit")}
          </Button>
          <Button
            type="button"
            variant="gold"
            size="lg"
            disabled={pending}
            data-testid="create-solo"
            className="w-full"
            onClick={() => void submit(true)}
          >
            {t("create.solo")}
          </Button>
        </div>
        <p className="text-center text-sm leading-relaxed text-drift">{t("create.modes")}</p>
      </div>

      {pending && <Generating />}
    </form>
  );
}
