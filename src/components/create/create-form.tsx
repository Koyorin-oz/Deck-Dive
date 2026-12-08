"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SparklesIcon, WifiOffIcon } from "lucide-react";
import { toast } from "sonner";
import { DeckDropzone, type LoadedDeck } from "@/components/create/deck-dropzone";
import { Generating } from "@/components/create/generating";
import { PlayerFields } from "@/components/create/player-fields";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useProfile } from "@/hooks/use-profile";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import {
  DEFAULT_QUESTION_COUNT,
  DEFAULT_SECONDS,
  MAX_TOTAL_CHARS,
  QUESTION_COUNTS,
  SECONDS_OPTIONS,
} from "@/lib/game/constants";
import { useI18n } from "@/lib/i18n/provider";
import { fitDecks } from "@/lib/pptx/fit";

export function CreateForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const profile = useProfile();
  const [decks, setDecks] = useState<LoadedDeck[]>([]);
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

  async function submit(sample: boolean) {
    const name = profile.name.trim();
    if (name === "") {
      setNameMissing(true);
      toast.error(t("create.needName"));
      document.getElementById("player-name")?.focus();
      return;
    }
    if (!sample && decks.length === 0) {
      toast.error(t("create.needDeck"));
      return;
    }
    setPending(true);
    try {
      const created = await api.create({
        host: { name, avatar: profile.avatar },
        questionCount,
        secondsPerQuestion: seconds,
        lang: locale,
        ...(sample
          ? { sample: true }
          : { decks: fitDecks(decks.map((d) => d.deck), Math.floor(MAX_TOTAL_CHARS * 0.95)) }),
      });
      credentialsStore(created.code).set({ playerId: created.playerId, token: created.token });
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
        <DeckDropzone decks={decks} onChange={setDecks} disabled={pending} />
        {config && (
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
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {t("create.submit")}
        </Button>
        <div className="flex flex-col items-center gap-1 text-center">
          <Button type="button" variant="link" disabled={pending} onClick={() => void submit(true)}>
            {t("create.sample")}
          </Button>
          <p className="text-sm text-drift">{t("create.sample.hint")}</p>
        </div>
      </div>

      {pending && <Generating />}
    </form>
  );
}
