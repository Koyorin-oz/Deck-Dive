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
import type { PublicPlayer, PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface FinaleProps {
  code: string;
  state: PublicState;
  token: string;
}

const STEP = [
  { height: "h-28 sm:h-36", tone: "bg-gold text-abyss", order: "order-2", sprite: 76 },
  { height: "h-20 sm:h-24", tone: "bg-foam/85 text-abyss", order: "order-1", sprite: 56 },
  { height: "h-14 sm:h-16", tone: "bg-coral/85 text-abyss", order: "order-3", sprite: 56 },
];

function Podium({ players, youId }: { players: PublicPlayer[]; youId: string | null }) {
  const { t, n } = useI18n();
  return (
    <ol className="mx-auto flex w-full max-w-xl items-end justify-center gap-2 sm:gap-4">
      {players.map((player, rank) => (
        <li key={player.id} className={cn("flex max-w-48 min-w-0 flex-1 flex-col items-center", STEP[rank].order)}>
          <Sprite
            id={player.avatar}
            size={STEP[rank].sprite}
            className="animate-bob"
            style={{ animationDelay: `${rank * -0.7}s` }}
          />
          <span
            className={cn(
              "mt-1 max-w-full truncate px-1.5 font-display text-2xl leading-tight",
              player.id === youId ? "bg-lumen text-abyss" : "text-foam",
            )}
          >
            {player.name}
          </span>
          <span className="font-display text-xl leading-tight text-lumen tabular-nums">
            {t("end.reached", { m: n(player.depth) })}
          </span>
          <div
            className={cn(
              "px-corners mt-2 flex w-full items-start justify-center pt-1 font-display text-5xl leading-none",
              STEP[rank].height,
              STEP[rank].tone,
            )}
          >
            {rank + 1}
          </div>
        </li>
      ))}
    </ol>
  );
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 pt-2 pb-16 sm:px-6">
      <header className="flex flex-col items-center gap-1 text-center">
        <p className="font-display text-xl tracking-[0.3em] text-drift uppercase">
          {state.decks.map((deck) => deck.name).join(" · ")}
        </p>
        <h1
          data-testid="finale-title"
          className="animate-pop glow-gold font-display text-5xl leading-none text-gold sm:text-7xl"
        >
          {solo ? t("end.solo") : youWon ? t("end.you") : t("end.winner", { name: winner.name })}
        </h1>
        {winner && winner.depth >= TRENCH_DEPTH_M && (
          <p className="font-display text-2xl text-lumen">{t("end.trench")}</p>
        )}
      </header>

      <Podium players={state.players.slice(0, 3)} youId={youId} />

      <section className="panel flex flex-col items-center gap-3 p-5 text-center sm:p-6">
        <Link
          href={`/room/${code}/review`}
          className={cn(buttonVariants({ variant: "default", size: "lg" }), "w-full sm:w-auto sm:min-w-80")}
        >
          <BookOpenCheckIcon />
          {t("end.review")}
        </Link>
        <p className="font-display text-xl leading-snug text-drift">{t("end.review.hint")}</p>
      </section>

      {state.players.length > 3 && (
        <section className="panel flex flex-col gap-3 p-5 sm:p-6">
          <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">{t("end.ranking")}</h2>
          <ol className="flex flex-col">
            {state.players.map((player, rank) => (
              <li
                key={player.id}
                className={cn(
                  "flex items-center gap-3 border-b border-line/60 py-1.5 last:border-b-0",
                  player.id === youId && "bg-lumen/10",
                )}
              >
                <span className="w-8 text-right font-display text-2xl text-drift tabular-nums">{rank + 1}</span>
                <Sprite id={player.avatar} size={28} />
                <span className="min-w-0 flex-1 truncate font-display text-2xl text-foam">{player.name}</span>
                <span className="font-display text-xl text-lumen tabular-nums">{n(player.depth)} m</span>
                <span className="w-24 text-right font-display text-xl text-gold tabular-nums">
                  {t("end.pts", { n: n(player.score) })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-col items-center gap-2">
        {state.nextCode ? (
          <>
            {!state.you?.isHost && <p className="font-display text-xl text-lumen">{t("end.nextReady")}</p>}
            <Button
              variant="gold"
              size="lg"
              disabled={pending}
              className="w-full sm:w-auto sm:min-w-80"
              onClick={() => void joinNext(state.nextCode!)}
            >
              {t("end.joinNext")}
            </Button>
          </>
        ) : state.you?.isHost ? (
          <>
            <Button
              variant="gold"
              size="lg"
              disabled={pending}
              className="w-full sm:w-auto sm:min-w-80"
              onClick={() => void rematch()}
            >
              <RotateCwIcon />
              {t("end.rematch")}
            </Button>
            <p className="font-display text-lg text-drift">{t("end.rematch.hint")}</p>
          </>
        ) : (
          <Link href="/new" className={buttonVariants({ variant: "outline" })}>
            {t("home.create.cta")}
          </Link>
        )}
      </div>
    </div>
  );
}
