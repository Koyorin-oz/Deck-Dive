"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, SparklesIcon, WifiOffIcon } from "lucide-react";
import { toast } from "sonner";
import { DeckDropzone, type LoadedDeck } from "@/components/create/deck-dropzone";
import { DiveGate, diveBlocked, QuotaLine, quotaShortText } from "@/components/account/dive-gate";
import { Generating } from "@/components/create/generating";
import { PlayerFields } from "@/components/create/player-fields";
import { Sprite } from "@/components/sea/sprite";
import { SOURCE_EVENT } from "@/components/site/chrome";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { refreshAccount, useAccount } from "@/hooks/use-account";
import { useProfile } from "@/hooks/use-profile";
import { useScene } from "@/hooks/use-scene";
import { api, ApiError, credentialsStore, errorKey, uploadsLeftIn } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import {
  DEFAULT_PARTY_LIVES,
  DEFAULT_QUESTION_COUNT,
  DEFAULT_SECONDS,
  MAX_DECKS,
  MAX_PARTY_PLAYERS,
  MAX_TOTAL_CHARS,
  PARTY_LIVES,
  SECONDS_OPTIONS,
} from "@/lib/game/constants";
import { PLAN_LIMITS } from "@/lib/game/plans";
import type { GameMode } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { fitDecks } from "@/lib/pptx/fit";
import { STARTERS, type StarterId } from "@/lib/questions/starters/catalog";
import { cn } from "@/lib/utils";

type QuestionSource = "decks" | "starters";

const TAB =
  "inline-flex h-10 flex-1 cursor-pointer items-center justify-center border px-3 font-display text-xl tracking-[0.1em] whitespace-nowrap uppercase outline-none transition-[background-color,color,border-color,box-shadow] duration-150";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readHash() {
  return window.location.hash;
}

export function CreateForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const profile = useProfile();
  const [decks, setDecks] = useState<LoadedDeck[]>([]);
  const [starters, setStarters] = useState<StarterId[]>([]);
  const [chosen, setSource] = useState<QuestionSource | null>(null);
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => "");
  const source: QuestionSource = chosen ?? (hash === "#starters" ? "starters" : "decks");
  const [chosenMode, setMode] = useState<GameMode | null>(null);
  const mode: GameMode = chosenMode ?? (hash === "#party" ? "party" : "classic");
  const party = mode === "party";
  const [lives, setLives] = useState<number>(DEFAULT_PARTY_LIVES);
  const [isPublic, setPublic] = useState(false);
  const [questionCount, setQuestionCount] = useState<number>(DEFAULT_QUESTION_COUNT);
  const [seconds, setSeconds] = useState<number>(DEFAULT_SECONDS);
  const [config, setConfig] = useState<{ ai: boolean; provider: string | null } | null>(null);
  const [pending, setPending] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const me = useAccount();
  const plan = PLAN_LIMITS[me?.account?.plan ?? "free"];
  const blocked = diveBlocked(me, source);
  const uploadsLeft = me?.quota?.left ?? null;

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

  useScene({ waterline: "-45vh", depth: 0.1, reef: true });

  // The menu can ask for the starters while this page is already open.
  useEffect(() => {
    const onSource = (event: Event) => {
      const wanted = (event as CustomEvent<QuestionSource>).detail;
      if (wanted === "decks" || wanted === "starters") setSource(wanted);
    };
    window.addEventListener(SOURCE_EVENT, onSource);
    return () => window.removeEventListener(SOURCE_EVENT, onSource);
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
    if (!party && !plan.questionCounts.includes(questionCount)) {
      toast.error(t("error.pro_only"));
      return;
    }
    if (source === "decks" && uploadsLeft !== null && decks.length > uploadsLeft) {
      toast.error(quotaShortText(t, uploadsLeft));
      return;
    }
    setPending(true);
    try {
      const created = await api.create({
        host: { name, avatar: profile.avatar },
        questionCount,
        secondsPerQuestion: seconds,
        lang: locale,
        mode,
        lives,
        isPublic: isPublic && !solo,
        ...(source === "starters"
          ? { starters }
          : { decks: fitDecks(decks.map((d) => d.deck), Math.floor(MAX_TOTAL_CHARS * 0.95)) }),
      });
      credentialsStore(created.code).set({ playerId: created.playerId, token: created.token });
      void refreshAccount();
      // Solo skips the waiting room. If the start fails, the lobby is still there.
      if (solo) await api.start(created.code, created.token).catch(() => undefined);
      sfx.go();
      router.push(`/room/${created.code}`);
    } catch (error) {
      const left = uploadsLeftIn(error);
      toast.error(left === null ? t(errorKey(error)) : quotaShortText(t, left));
      // The session may have ended or the day's uploads run out since the page loaded.
      if (error instanceof ApiError && (error.code === "need_account" || error.code === "quota_reached")) {
        void refreshAccount();
      }
      setPending(false);
    }
  }

  return (
    <form
      className="mx-auto flex w-full max-w-[880px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(false);
      }}
    >
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="glitch glitch-sm text-6xl">DECKDIVE</p>
        <h1 className="glow-lumen font-display text-2xl leading-none tracking-[0.3em] text-lumen uppercase">
          {t("create.title")}
        </h1>
      </header>

      <div className="grid items-start gap-7 md:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-7">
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
          </section>

          <section className="panel flex flex-col gap-4 p-5">
            <h2 className="pane-title">{t("create.step.settings")}</h2>
            <div className="flex flex-col gap-2">
              <Label id="game-mode">{t("mode.label")}</Label>
              <div role="group" aria-labelledby="game-mode" className="flex gap-2">
                {(["classic", "party"] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    data-testid={`mode-${id}`}
                    disabled={pending}
                    onClick={() => setMode(id)}
                    className={cn(
                      TAB,
                      mode === id
                        ? "border-lumen bg-lumen/12 text-lumen shadow-[0_0_12px_rgb(77_227_255/0.3)]"
                        : "border-line bg-[rgb(11_21_38/0.85)] text-drift hover:border-lumen hover:text-foam focus-visible:border-lumen focus-visible:text-foam",
                    )}
                  >
                    {t(`mode.${id}`)}
                  </button>
                ))}
              </div>
              <p className="font-display text-base leading-snug text-drift">{t(`mode.${mode}.sub`)}</p>
            </div>
            {party ? (
              <div className="flex flex-col gap-2">
                <Label id="party-lives">{t("create.lives")}</Label>
                <ToggleGroup
                  aria-labelledby="party-lives"
                  value={[String(lives)]}
                  onValueChange={(value) => {
                    if (value[0]) setLives(Number(value[0]));
                  }}
                >
                  {PARTY_LIVES.map((count) => (
                    <ToggleGroupItem key={count} value={String(count)}>
                      {count}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Label id="question-count">{t("create.questions")}</Label>
                <ToggleGroup
                  aria-labelledby="question-count"
                  className="w-full flex-nowrap"
                  value={[String(questionCount)]}
                  onValueChange={(value) => {
                    if (value[0]) setQuestionCount(Number(value[0]));
                  }}
                >
                  {PLAN_LIMITS.pro.questionCounts.map((count) => {
                    const locked = !plan.questionCounts.includes(count);
                    return (
                      <ToggleGroupItem
                        key={count}
                        value={String(count)}
                        disabled={locked}
                        title={locked ? t("pro.only") : undefined}
                        className={cn("relative min-w-0 flex-1 px-0", locked && "opacity-60")}
                      >
                        {count}
                        {locked && (
                          <span className="absolute -top-2 right-0.5 bg-gold px-1 text-xs leading-4 tracking-[0.1em] text-shallow">
                            PRO
                          </span>
                        )}
                      </ToggleGroupItem>
                    );
                  })}
                </ToggleGroup>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label id="question-seconds">{t(party ? "create.fuse" : "create.seconds")}</Label>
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
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              data-testid="public-toggle"
              disabled={pending}
              onClick={() => setPublic((value) => !value)}
              className="group flex cursor-pointer items-center gap-3 text-left outline-none"
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center border transition-[background-color,border-color,box-shadow] group-hover:border-lumen group-focus-visible:border-lumen",
                  isPublic ? "border-lumen bg-lumen text-abyss shadow-[0_0_10px_rgb(77_227_255/0.4)]" : "border-line",
                )}
              >
                {isPublic && <CheckIcon className="size-4" />}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-display text-xl leading-none tracking-[0.1em] text-foam uppercase">
                  {t("create.public")}
                </span>
                <span className="font-display text-base leading-tight text-drift">{t("create.public.sub")}</span>
              </span>
            </button>
          </section>
        </div>

        <div className="flex flex-col gap-7">
          <section className="panel flex flex-col gap-4 p-5">
            <h2 className="pane-title">{t("create.step.decks")}</h2>
            <div role="group" aria-label={t("create.source")} className="flex gap-2">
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
                      ? "border-lumen bg-lumen/12 text-lumen shadow-[0_0_12px_rgb(77_227_255/0.3)]"
                      : "border-line bg-[rgb(11_21_38/0.85)] text-drift hover:border-lumen hover:text-foam focus-visible:border-lumen focus-visible:text-foam",
                  )}
                >
                  {t(`create.tab.${id}`)}
                </button>
              ))}
            </div>

            {source === "starters" && (
              <div className="flex flex-col gap-3">
                <p className="font-display text-lg leading-snug text-drift">{t("starters.hint", { max: MAX_DECKS })}</p>
                <ul className="flex flex-col gap-2">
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
                            "flex w-full cursor-pointer items-center gap-3 border px-3 py-2.5 text-left outline-none transition-[background-color,border-color,box-shadow] duration-150",
                            selected
                              ? "border-lumen bg-lumen/10 shadow-[0_0_12px_rgb(77_227_255/0.25)]"
                              : "border-line bg-[rgb(11_21_38/0.78)] hover:border-lumen focus-visible:border-lumen",
                          )}
                        >
                          <Sprite id={starter.mascot} size={40} className="shrink-0" />
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="font-display text-2xl leading-none tracking-[0.06em] text-foam uppercase">
                              {starter.name[locale]}
                            </span>
                            <span className="font-display text-base leading-tight text-drift">
                              {starter.blurb[locale]}
                            </span>
                          </span>
                          <span className="shrink-0 font-display text-lg leading-none whitespace-nowrap text-gold">
                            {t("starters.count", { n: starter.count })}
                          </span>
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center border",
                              selected ? "border-lumen bg-lumen text-abyss" : "border-line",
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

            {source === "decks" && <DeckDropzone decks={decks} onChange={setDecks} disabled={pending} max={plan.decks} />}
            {source === "decks" && config && (
              <p className="flex items-start gap-2 font-display text-lg leading-snug text-drift">
                {config.ai ? (
                  <SparklesIcon className="mt-1 size-4 shrink-0 text-gold" />
                ) : (
                  <WifiOffIcon className="mt-1 size-4 shrink-0 text-gold" />
                )}
                <span>
                  {config.ai ? t("create.ai.on", { provider: config.provider ?? "LLM API" }) : t("create.ai.off")}
                </span>
              </p>
            )}
          </section>

          {me && blocked ? (
            <DiveGate me={me} next={`/new${hash}`} onStarters={() => setSource("starters")} />
          ) : (
            <div className="flex flex-col gap-5 px-1.5">
              <button
                type="submit"
                disabled={pending}
                data-testid="create-room"
                className="ring-button h-[60px] w-full text-2xl disabled:pointer-events-none disabled:opacity-50"
              >
                <span aria-hidden>▼</span>
                {t(party ? "create.submit.party" : "create.submit")}
                <span aria-hidden>▼</span>
              </button>
              {!party && (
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
              )}
              <p className="text-center font-display text-lg leading-snug text-drift">
                {party ? t("create.modes.party", { max: MAX_PARTY_PLAYERS }) : t("create.modes")}
              </p>
              {me && <QuotaLine me={me} source={source} selected={decks.length} />}
            </div>
          )}
        </div>
      </div>

      {pending && <Generating />}
    </form>
  );
}
