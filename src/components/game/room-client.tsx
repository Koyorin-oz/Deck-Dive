"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Dive } from "@/components/game/dive";
import { Finale } from "@/components/game/finale";
import { JoinGate } from "@/components/game/join-gate";
import { Lobby } from "@/components/game/lobby";
import { PartyRoom } from "@/components/game/party-room";
import { Countdown } from "@/components/game/countdown";
import { Notice } from "@/components/site/notice";
import { Sprite } from "@/components/sea/sprite";
import { buttonVariants } from "@/components/ui/button";
import { useScene } from "@/hooks/use-scene";
import { useRoom } from "@/hooks/use-room";
import { sfx } from "@/lib/client/sound";
import { normalizeRoomCode, ROOM_TTL_DAYS, TRENCH_DEPTH_M } from "@/lib/game/constants";
import type { Phase } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

export function RoomClient() {
  const { t } = useI18n();
  const params = useParams<{ code: string }>();
  const code = normalizeRoomCode(params.code ?? "");
  const room = useRoom(code);
  const { state, credentials } = room;

  const me = state?.players.find((p) => p.id === state.you?.id);
  const phase = state?.phase;
  const party = state?.mode === "party";
  const seated = state?.you != null;
  const diving = !party && (phase === "countdown" || phase === "question" || phase === "reveal");
  const depth = me?.depth ?? 0;
  useScene(
    // A party never leaves the reef it gathered in.
    party && phase !== "lobby"
      ? { waterline: "-45vh", depth: phase === "finished" ? 0.3 : 0.2, reef: true, hud: seated }
      : diving
      ? {
          // The camera follows the diver down: the boat is out of sight a few hundred metres in.
          // Each result is read a little lower than the question it answers.
          waterline: `${Math.max(-45, 22 - depth / 14 - (phase === "reveal" ? 16 : 0)).toFixed(1)}vh`,
          // Square root: the first metres matter most to the eye, as they do to the light.
          depth: Math.sqrt(depth / TRENCH_DEPTH_M) * 0.95,
          hud: true,
        }
      : phase === "lobby"
        ? { waterline: "-45vh", depth: 0.12, reef: true, hud: state?.you != null }
        : { waterline: "-45vh", depth: phase === "finished" ? 0.72 : 0.5 },
  );

  const previous = useRef<{ phase: Phase; players: number } | null>(null);
  useEffect(() => {
    if (!state) return;
    const before = previous.current;
    previous.current = { phase: state.phase, players: state.players.length };
    if (!before) return;
    if (state.phase === "lobby" && state.players.length > before.players) sfx.join();
    if (before.phase === state.phase) return;
    // A new screen starts at its top, wherever the last one was scrolled to.
    window.scrollTo({ top: 0 });
    if (state.phase === "question") sfx.go();
    if (state.phase === "reveal" && me?.last) (me.last.correct ? sfx.correct : sfx.wrong)();
    if (state.phase === "reveal" && state.mode === "party") sfx.pop();
    if (state.phase === "finished") sfx.win();
  }, [state, me]);

  if (room.missing) {
    return (
      <Notice
        creature="crab"
        title={t("room.notFound.title")}
        body={t("room.notFound.body", { days: ROOM_TTL_DAYS })}
      >
        <Link href="/" className={buttonVariants({ variant: "default" })}>
          {t("common.home")}
        </Link>
      </Notice>
    );
  }

  if (!state || credentials === undefined) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="angler" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">
          {room.offline ? t("room.reconnecting") : t("common.loading")}
        </p>
      </div>
    );
  }

  let screen: React.ReactNode;
  if (!state.you || !credentials) {
    screen =
      state.phase === "lobby" ? (
        <JoinGate code={code} state={state} />
      ) : (
        <Notice
          creature="turtle"
          title={state.phase === "finished" ? t("spectate.finished.title") : t("spectate.started.title")}
          body={state.phase === "finished" ? t("spectate.finished.body") : t("spectate.started.body")}
        >
          <Link href="/" className={buttonVariants({ variant: "default" })}>
            {t("common.home")}
          </Link>
        </Notice>
      );
  } else if (state.phase === "lobby") {
    screen = <Lobby code={code} state={state} token={credentials.token} apply={room.apply} />;
  } else if (state.mode === "party") {
    screen = <PartyRoom code={code} state={state} token={credentials.token} offset={room.offset} apply={room.apply} />;
  } else if (state.phase === "countdown") {
    screen = <Countdown state={state} offset={room.offset} />;
  } else if (state.phase === "finished") {
    screen = <Finale code={code} state={state} token={credentials.token} />;
  } else {
    screen = <Dive code={code} state={state} token={credentials.token} offset={room.offset} apply={room.apply} />;
  }

  return (
    <>
      {room.offline && (
        <p
          role="status"
          className="animate-blink fixed top-[72px] left-1/2 z-30 -translate-x-1/2 border border-coral/50 bg-abyss/90 px-4 py-1 font-display text-lg tracking-[0.14em] whitespace-nowrap text-coral uppercase"
        >
          {t("room.reconnecting")}
        </p>
      )}
      {screen}
    </>
  );
}
