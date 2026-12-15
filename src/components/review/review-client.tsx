"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LinkIcon, PrinterIcon, RotateCwIcon } from "lucide-react";
import { toast } from "sonner";
import { Practice } from "@/components/review/practice";
import { QuestionCard } from "@/components/review/question-card";
import { Sprite } from "@/components/sea/sprite";
import { Notice } from "@/components/site/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError, credentialsStore, errorKey } from "@/lib/client/api";
import { useLocalStore } from "@/lib/client/local-store";
import { normalizeRoomCode, ROOM_TTL_DAYS } from "@/lib/game/constants";
import { explanationsOffered } from "@/lib/game/explain";
import type { ReviewItem, ReviewPayload } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

type Load =
  | { status: "loading" }
  | { status: "ready"; review: ReviewPayload }
  | { status: "error"; code: string };

function Tile({ label, value, detail, accent }: { label: string; value: string; detail?: string; accent: string }) {
  return (
    <div className="panel flex flex-col gap-1 px-4 py-3">
      <span className="font-display text-base leading-none tracking-[0.16em] text-drift uppercase">{label}</span>
      <span className={`font-display text-4xl leading-none tabular-nums ${accent}`}>{value}</span>
      {detail && <span className="font-display text-lg leading-none text-drift">{detail}</span>}
    </div>
  );
}

function Cards({
  items,
  playerCount,
  party,
  seat,
}: {
  items: ReviewItem[];
  playerCount: number;
  party: boolean;
  seat?: { code: string; token: string };
}) {
  return (
    <div className="flex flex-col gap-4">
      {items.map((item) => (
        <QuestionCard key={item.index} item={item} playerCount={playerCount} party={party} seat={seat} />
      ))}
    </div>
  );
}

export function ReviewClient() {
  const { t, n, locale } = useI18n();
  const params = useParams<{ code: string }>();
  const code = normalizeRoomCode(params.code ?? "");
  const credentials = useLocalStore(credentialsStore(code));
  const token = credentials?.token ?? null;
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [practice, setPractice] = useState(false);

  // A personal link carries the seat in the fragment, which never reaches a server.
  useEffect(() => {
    const adopt = () => {
      const match = /^#t=([a-f0-9]{48})$/.exec(window.location.hash);
      if (!match) return;
      credentialsStore(code).set({ playerId: "", token: match[1] });
      window.history.replaceState(null, "", window.location.pathname);
    };
    adopt();
    window.addEventListener("hashchange", adopt);
    return () => window.removeEventListener("hashchange", adopt);
  }, [code]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .review(code, token)
      .then((review) => !cancelled && setLoad({ status: "ready", review }))
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ status: "error", code: error instanceof ApiError ? error.code : "network" });
      });
    return () => {
      cancelled = true;
    };
  }, [code, token, attempt]);

  const home = (
    <Link href="/" className={buttonVariants({ variant: "outline" })}>
      {t("common.home")}
    </Link>
  );

  if (credentials === undefined || (token && load.status === "loading")) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="angler" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{t("common.loading")}</p>
      </div>
    );
  }

  if (!token || (load.status === "error" && load.code === "not_player")) {
    return (
      <Notice creature="octo" title={t("review.notPlayer.title")} body={t("review.notPlayer.body")}>
        {home}
      </Notice>
    );
  }

  if (load.status === "error") {
    if (load.code === "not_found") {
      return (
        <Notice creature="crab" title={t("room.notFound.title")} body={t("room.notFound.body", { days: ROOM_TTL_DAYS })}>
          {home}
        </Notice>
      );
    }
    if (load.code === "not_finished") {
      return (
        <Notice creature="turtle" title={t("review.notFinished.title")} body={t("review.notFinished.body")}>
          <Link href={`/room/${code}`} className={buttonVariants({ variant: "default" })}>
            {t("review.backToRoom")}
          </Link>
        </Notice>
      );
    }
    return (
      <Notice creature="squid" title={t("error.generic")} body={t(errorKey(new ApiError(load.code, 0)))}>
        <Button
          onClick={() => {
            setLoad({ status: "loading" });
            setAttempt((count) => count + 1);
          }}
        >
          {t("common.retry")}
        </Button>
        {home}
      </Notice>
    );
  }

  if (load.status !== "ready") return null;
  const review = load.review;
  const wrong = review.items.filter((item) => !item.correct);
  const right = review.items.filter((item) => item.correct);
  const solo = review.playerCount === 1;
  const party = review.mode === "party";
  const seat = explanationsOffered(review.generator) ? { code, token } : undefined;
  const mine = review.items.filter((item) => item.askedTo === null).length;
  const finished = review.finishedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(review.finishedAt))
    : null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${code}/review#t=${token}`);
      toast.success(t("review.link.copied"));
    } catch {
      toast.error(t("error.generic"));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-[72px] pb-16 sm:px-6 print:pt-2">
      <header className="flex flex-wrap items-center gap-4">
        <Sprite id={review.player.avatar} size={64} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg tracking-[0.2em] text-drift uppercase">
            {t("review.subtitle", { code })}
            {finished && ` · ${finished}`}
          </p>
          <h1 className="glitch glitch-sm text-5xl tracking-[0.06em] uppercase sm:text-6xl print:[animation:none] print:[text-shadow:none]">{t("review.title")}</h1>
          <p className="truncate font-display text-2xl text-lumen">
            {t("review.you", { name: review.player.name })} · {review.decks.map((deck) => deck.name).join(" · ")}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          label={t("review.rank")}
          value={solo ? "—" : `${review.rank}/${review.playerCount}`}
          detail={solo ? t("review.solo") : undefined}
          accent="text-foam"
        />
        {party ? (
          <>
            <Tile label={t("review.mode")} value={t("mode.party")} accent="text-gold" />
            <Tile label={t("review.asked")} value={n(review.questionCount)} accent="text-lumen" />
            <Tile label={t("review.rights")} value={`${review.correctCount}/${mine}`} accent="text-kelp" />
          </>
        ) : (
          <>
            <Tile label={t("review.score")} value={n(review.score)} accent="text-gold" />
            <Tile label={t("review.depth")} value={`${n(review.depth)} m`} accent="text-lumen" />
            <Tile
              label={t("review.accuracy")}
              value={`${review.correctCount}/${review.questionCount}`}
              detail={`${Math.round((review.correctCount / Math.max(1, review.questionCount)) * 100)} %`}
              accent="text-kelp"
            />
          </>
        )}
      </div>

      {!solo && review.winner && (
        <p className="font-display text-2xl text-drift">
          {party
            ? t("review.winner.party", { name: review.winner.name })
            : t("review.winner", { name: review.winner.name, m: n(review.winner.depth) })}
        </p>
      )}

      <div className="no-print flex flex-wrap gap-3">
        {wrong.length > 0 && (
          <Button onClick={() => setPractice(true)}>
            <RotateCwIcon />
            {t("review.practice")}
          </Button>
        )}
        <Button variant="outline" onClick={() => window.print()}>
          <PrinterIcon />
          {t("review.print")}
        </Button>
        <Button variant="outline" onClick={() => void copyLink()}>
          <LinkIcon />
          {t("review.link")}
        </Button>
      </div>

      <Tabs defaultValue={wrong.length > 0 ? "wrong" : "all"} className="gap-4">
        <TabsList className="no-print">
          <TabsTrigger value="wrong">{t("review.tab.wrong", { n: wrong.length })}</TabsTrigger>
          <TabsTrigger value="right">{t("review.tab.right", { n: right.length })}</TabsTrigger>
          <TabsTrigger value="all">{t("review.tab.all", { n: review.items.length })}</TabsTrigger>
        </TabsList>
        <TabsContent value="wrong">
          {wrong.length > 0 ? (
            <Cards items={wrong} playerCount={review.playerCount} party={party} seat={seat} />
          ) : (
            <div className="panel flex flex-col items-center gap-2 px-5 py-10 text-center">
              <Sprite id="angler" size={72} className="animate-bob" />
              <h2 className="glow-gold font-display text-4xl text-gold">{t("review.perfect.title")}</h2>
              <p className="font-display text-2xl text-drift">{t("review.perfect.body")}</p>
            </div>
          )}
        </TabsContent>
        <TabsContent value="right">
          {right.length > 0 ? (
            <Cards items={right} playerCount={review.playerCount} party={party} seat={seat} />
          ) : (
            <p className="panel px-5 py-8 text-center font-display text-2xl text-drift">{t("review.empty.right")}</p>
          )}
        </TabsContent>
        <TabsContent value="all">
          <Cards items={review.items} playerCount={review.playerCount} party={party} seat={seat} />
        </TabsContent>
      </Tabs>

      {(review.generator === "offline" || review.generator === "sample") && (
        <p className="font-display text-lg text-drift">
          {t(review.generator === "offline" ? "review.offlineNote" : "review.sampleNote")}
        </p>
      )}

      <div className="no-print flex flex-wrap gap-3">
        <Link href={`/room/${code}`} className={buttonVariants({ variant: "ghost" })}>
          {t("review.backToRoom")}
        </Link>
      </div>

      <Practice items={wrong} open={practice} onOpenChange={setPractice} />
    </div>
  );
}
