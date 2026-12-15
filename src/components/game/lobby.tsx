"use client";

import { useState, useSyncExternalStore } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { Chat } from "@/components/game/chat";
import { DeckList } from "@/components/game/deck-list";
import { QrCode } from "@/components/game/qr";
import { INNER_RING, perches, Rock } from "@/components/game/ring";
import { InviteFriends } from "@/components/friends/invite-friends";
import { Sprite } from "@/components/sea/sprite";
import { api, errorKey } from "@/lib/client/api";
import { MIN_PARTY_PLAYERS } from "@/lib/game/constants";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface LobbyProps {
  code: string;
  state: PublicState;
  token: string;
  apply: (state: PublicState) => void;
}

const noop = () => () => {};

export function Lobby({ code, state, token, apply }: LobbyProps) {
  const { t } = useI18n();
  const [starting, setStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  // The address the browser is on, so the link works wherever the app is hosted.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
  const link = `${origin}/room/${code}`;
  const youId = state.you?.id ?? null;
  const isHost = state.you?.isHost ?? false;
  const host = state.players.find((p) => p.isHost);
  const seats = perches(state.players, youId);
  const crowded = state.players.length > INNER_RING;
  const party = state.mode === "party";
  const short = party && state.players.length < MIN_PARTY_PLAYERS;

  async function start() {
    setStarting(true);
    try {
      apply(await api.start(code, token));
    } catch (error) {
      toast.error(t(errorKey(error)));
      setStarting(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success(t("lobby.linkCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("error.generic"));
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="no-print fixed inset-x-0 top-2 z-20 flex justify-center px-2">
        <div className="flex w-full max-w-[520px] items-start justify-between gap-2">
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">{t("hud.room")}</p>
            <p className="glow-lumen mt-1 font-display text-[32px] leading-none tracking-[0.08em] text-lumen">{code}</p>
          </div>
          <p className="pt-4 font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">
            {party ? t("mode.party") : t("lobby.ring")}
          </p>
          <div className="pod min-w-[86px] px-3 pt-1.5 pb-2 text-right">
            <p className="font-display text-xs leading-none tracking-[0.3em] text-drift uppercase">{t("hud.ready")}</p>
            <p className="glow-coral mt-1 font-display text-[32px] leading-none text-coral tabular-nums">
              {state.players.length}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-7 px-4 pt-[84px] pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col items-center gap-2">
          <header className="flex flex-col items-center gap-2 text-center">
            <p className="glitch glitch-sm text-5xl">DECKDIVE</p>
            <p className="glow-lumen font-display text-xl leading-none tracking-[0.3em] text-lumen uppercase">
              {t("lobby.players", { n: state.players.length })}
            </p>
            <p className="font-display text-lg leading-snug tracking-[0.08em] text-drift">
              {isHost
                ? short
                  ? t("party.need")
                  : party
                    ? t("party.share")
                    : state.players.length === 1
                      ? t("lobby.alone")
                      : t("lobby.share")
                : t("lobby.waitingFor", { name: host?.name ?? "…" })}
            </p>
          </header>

          <div className="relative w-full md:aspect-[16/10] md:max-h-[46vh] md:min-h-[330px]">
            <div className="flex flex-col items-center py-4 md:absolute md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:py-0">
              <span aria-hidden className="animate-blink -mb-1 ml-14 font-display text-xl leading-none text-drift">
                z
              </span>
              <Sprite id="angler" size={crowded ? 56 : 72} className="animate-bob" style={{ animationDuration: "4.6s" }} />
              <span aria-hidden className="mt-1 h-2 w-14 rounded-[50%] bg-abyss/55" />
            </div>
            <ul
              data-testid="player-list"
              className="flex flex-wrap justify-center gap-x-4 gap-y-5 md:static md:block"
            >
              {state.players.map((player, index) => {
                const seat = seats.get(player.id) ?? { x: 50, y: 50 };
                const isYou = player.id === youId;
                return (
                  <li
                    key={player.id}
                    className={cn(
                      "animate-pop flex w-[84px] flex-col items-center text-center md:absolute md:-ml-[42px] md:-translate-y-1/2",
                      !player.connected && "opacity-45",
                    )}
                    style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                  >
                    <Sprite
                      id={player.avatar}
                      size={crowded ? 36 : 48}
                      className={cn("animate-bob relative z-[1]", isYou && "drop-shadow-[0_0_8px_rgb(255_93_143/0.7)]")}
                      // Out of step with each other, like things that float.
                      style={{ animationDelay: `${(index % 5) * -0.6}s` }}
                      title={t(`avatar.${player.avatar}`)}
                    />
                    <Rock wide={!crowded} />
                    <span className="mt-1 max-w-full truncate font-display text-base leading-none tracking-[0.14em] text-foam uppercase">
                      {player.name}
                    </span>
                    <span className="mt-0.5 font-display text-sm leading-none tracking-[0.14em] uppercase">
                      {player.isHost && <span className="text-gold">{t("lobby.host")}</span>}
                      {player.isHost && isYou && <span className="text-drift"> · </span>}
                      {isYou && <span className="text-coral">{t("lobby.you")}</span>}
                      {!player.isHost && !isYou && "\u00a0"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex w-full max-w-[600px] flex-col gap-4 px-1.5 pt-2">
            {isHost ? (
              <button
                type="button"
                disabled={starting || short}
                data-testid="start-game"
                className="ring-button h-[66px] w-full text-[26px] whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 max-sm:text-xl max-sm:tracking-[0.08em]"
                onClick={() => void start()}
              >
                <span aria-hidden>▼</span>
                {t(party ? "party.start" : "lobby.start")}
                <span aria-hidden>▼</span>
              </button>
            ) : (
              <p className="animate-blink py-4 text-center font-display text-2xl tracking-[0.2em] text-drift uppercase">
                {t("lobby.waiting")}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="font-display text-base tracking-[0.2em] text-drift uppercase">
                {t("lobby.readyCount", { n: state.players.length })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <InviteFriends code={code} token={token} />
                <button type="button" className="ghost-button px-3 py-1.5 text-base" onClick={() => void copyLink()}>
                  {copied ? <CheckIcon className="size-4" /> : <LinkIcon className="size-4" />}
                  {t("lobby.invite")}
                </button>
              </div>
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-7 px-1 lg:pt-2">
          <section className="panel flex flex-col gap-3 p-4">
            <h2 className="pane-title">{t("lobby.code")}</h2>
            <p className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
              <span
                data-testid="room-code"
                className="glow-lumen font-display text-6xl leading-none tracking-[0.14em] text-lumen"
              >
                {code}
              </span>
              {state.isPublic && (
                <span className="mb-1 border border-gold/40 bg-gold/10 px-2 font-display text-base leading-[22px] tracking-[0.1em] text-gold uppercase">
                  {t("lobby.public")}
                </span>
              )}
            </p>
            {origin !== "" && (
              <p className="truncate font-display text-base tracking-[0.06em] text-drift">
                {link.replace(/^https?:\/\//, "")}
              </p>
            )}
            <div className="flex items-end gap-3">
              {origin !== "" && <QrCode value={link} label={t("lobby.qr")} className="size-28" />}
              <button type="button" className="ghost-button px-3 py-1.5 text-base" onClick={() => void copyLink()}>
                {copied ? <CheckIcon className="size-4" /> : <LinkIcon className="size-4" />}
                {t("lobby.copyLink")}
              </button>
            </div>
          </section>
          <Chat code={code} token={token} state={state} apply={apply} />
          <section className="panel p-4">
            <DeckList state={state} />
          </section>
        </aside>
      </div>
    </div>
  );
}
