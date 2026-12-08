"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenCheckIcon, RotateCwIcon } from "lucide-react";
import { toast } from "sonner";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { TRENCH_DEPTH_M } from "@/lib/game/constants";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface FinaleProps {
  code: string;
  state: PublicState;
  token: string;
}

export function Finale({ code, state, token }: FinaleProps) {
  const { t, n } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const youId = state.you?.id ?? null;
  const me = state.players.find((p) => p.id === youId);
  const winner = state.players[0];
  const solo = state.players.length === 1;
  const youWon = winner?.id === youId;

  async function rematch() {
    setPending(true);
    try {
      const seat = await api.rematch(code, token);
      credentialsStore(seat.code).set({ playerId: seat.playerId, token: seat.token });
      router.push(`/room/${seat.code}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  async function joinNext(nextCode: string) {
    if (!me) return;
    setPending(true);
    try {
      if (!credentialsStore(nextCode).get()) {
        const seat = await api.join(nextCode, { name: me.name, avatar: me.avatar });
        credentialsStore(nextCode).set({ playerId: seat.playerId, token: seat.token });
      }
      router.push(`/room/${nextCode}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="glitch glitch-sm text-4xl">DECKDIVE</p>
          <p className="font-display text-base tracking-[0.3em] text-drift uppercase">{t("end.complete")}</p>
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <p className="font-display text-[88px] leading-[0.8] text-foam tabular-nums">{n(me?.score ?? 0)}</p>
          <p className="glow-lumen pb-1 font-display text-2xl leading-none text-lumen tabular-nums">
            -{n(me?.depth ?? 0)}m
          </p>
        </div>
        <h1
          data-testid="finale-title"
          className={cn(
            "animate-pop font-display text-5xl leading-none tracking-[0.1em] uppercase sm:text-6xl",
            solo || youWon ? "glitch glitch-sm" : "glow-gold text-gold",
          )}
        >
          {solo ? t("end.solo") : youWon ? t("end.youWin") : t("end.wins", { name: winner.name })}
        </h1>
        <p className="font-display text-lg leading-snug tracking-[0.1em] text-drift">
          {winner && winner.depth >= TRENCH_DEPTH_M
            ? t("end.trench")
            : !solo && youWon
              ? t("end.deepest")
              : state.decks.map((deck) => deck.name).join(" · ")}
        </p>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="pane-title">{t("end.log")}</h2>
        <div className="relative h-3 bg-[#0b1526] shadow-[0_0_0_1px_var(--color-line)]">
          <span
            className="absolute inset-y-0 left-0 bg-lumen shadow-[0_0_12px_rgb(77_227_255/0.6)]"
            style={{ width: `${Math.min(100, ((me?.depth ?? 0) / TRENCH_DEPTH_M) * 100)}%` }}
          />
          {state.players
            .filter((player) => player.id !== youId)
            .map((player) => (
              <span
                key={player.id}
                className="absolute -top-1 -bottom-1 w-0.5 bg-gold"
                style={{ left: `${Math.min(100, (player.depth / TRENCH_DEPTH_M) * 100)}%` }}
              />
            ))}
        </div>
        <p className="flex justify-between font-display text-base tracking-[0.08em] text-drift">
          <span>0m</span>
          <span>{t("end.best", { m: n(TRENCH_DEPTH_M) })}</span>
        </p>
      </section>

      {!solo && (
        <section className="flex flex-col gap-2">
          <h2 className="pane-title">{t("end.ranking")}</h2>
          <ol className="flex flex-col">
            {state.players.map((player, rank) => (
              <li
                key={player.id}
                className={cn(
                  "flex items-center gap-3 border-b border-line/60 px-2 py-2 last:border-b-0",
                  player.id === youId && "bg-lumen/10",
                )}
              >
                <span
                  className={cn(
                    "w-7 text-right font-display text-2xl leading-none tabular-nums",
                    rank === 0 ? "text-gold" : "text-drift",
                  )}
                >
                  {rank + 1}
                </span>
                <Sprite id={player.avatar} size={28} />
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate font-display text-2xl leading-none",
                    player.id === youId ? "text-foam" : "text-foam/80",
                  )}
                >
                  {player.name}
                </span>
                <span className="font-display text-xl leading-none text-lumen tabular-nums">{n(player.depth)}m</span>
                <span className="w-24 text-right font-display text-xl leading-none text-coral tabular-nums">
                  {t("end.pts", { n: n(player.score) })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-col gap-5 px-1.5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Link
            href={`/room/${code}/review`}
            className={cn(buttonVariants({ variant: "gold", size: "lg" }), "h-14 w-full text-xl")}
          >
            <BookOpenCheckIcon aria-hidden />
            {t("end.review")}
          </Link>
          {state.nextCode ? (
            <Button
              size="lg"
              disabled={pending}
              className="h-14 w-full text-xl"
              onClick={() => void joinNext(state.nextCode!)}
            >
              {t("end.joinNext")}
            </Button>
          ) : state.you?.isHost ? (
            <Button size="lg" disabled={pending} className="h-14 w-full text-xl" onClick={() => void rematch()}>
              <RotateCwIcon aria-hidden />
              {t("end.rematch")}
            </Button>
          ) : (
            <Link href="/new" className={cn(buttonVariants({ variant: "default", size: "lg" }), "h-14 w-full text-xl")}>
              {t("home.create.cta")}
            </Link>
          )}
        </div>
        <p className="text-center font-display text-lg leading-snug text-drift">
          {state.nextCode && !state.you?.isHost
            ? t("end.nextReady")
            : `${t("end.review.hint")}${state.you?.isHost && !state.nextCode ? ` ${t("end.rematch.hint")}.` : ""}`}
        </p>
      </div>
    </div>
  );
}
