"use client";

import { useState, useSyncExternalStore } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { DeckList } from "@/components/game/deck-list";
import { QrCode } from "@/components/game/qr";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { api, errorKey } from "@/lib/client/api";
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
  const isHost = state.you?.isHost ?? false;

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pt-2 pb-16 sm:px-6">
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          {origin !== "" && <QrCode value={link} label={t("lobby.qr")} />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="font-display text-xl tracking-[0.2em] text-drift uppercase">{t("lobby.code")}</p>
            <p
              data-testid="room-code"
              className="glow-lumen font-display text-7xl leading-none tracking-[0.18em] text-foam sm:text-8xl"
            >
              {code}
            </p>
            <p className="font-display text-lg leading-snug text-drift">{t("lobby.share")}</p>
            <Button variant="outline" size="sm" className="self-start" onClick={() => void copyLink()}>
              {copied ? <CheckIcon /> : <LinkIcon />}
              {t("lobby.copyLink")}
            </Button>
          </div>
        </section>
        <section className="panel p-5 sm:p-6">
          <DeckList state={state} />
        </section>
      </div>

      <section className="panel flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="font-display text-2xl tracking-[0.14em] text-lumen uppercase">
          {t("lobby.players", { n: state.players.length })}
        </h2>
        <ul data-testid="player-list" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {state.players.map((player, index) => (
            <li
              key={player.id}
              className={cn(
                "px-corners animate-pop flex flex-col items-center gap-1 bg-shallow/70 px-2 py-3 text-center",
                player.id === state.you?.id && "shadow-[inset_0_0_0_2px_var(--color-lumen)]",
                !player.connected && "opacity-45",
              )}
            >
              <Sprite
                id={player.avatar}
                size={52}
                className="animate-bob"
                // Out of step with each other, like things that float.
                style={{ animationDelay: `${(index % 5) * -0.6}s` }}
                title={t(`avatar.${player.avatar}`)}
              />
              <span className="max-w-full truncate font-display text-xl leading-tight text-foam">
                {player.name}
              </span>
              <span className="font-display text-base leading-none tracking-wide text-drift uppercase">
                {[player.isHost ? t("lobby.host") : null, player.id === state.you?.id ? t("lobby.you") : null]
                  .filter(Boolean)
                  .join(" · ") || "\u00a0"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {isHost ? (
        <div className="flex flex-col items-center gap-2">
          <Button size="lg" variant="gold" disabled={starting} className="w-full sm:w-auto sm:min-w-80" onClick={() => void start()}>
            {t("lobby.start")}
          </Button>
          {state.players.length === 1 && (
            <p className="font-display text-lg text-drift">{t("lobby.alone")}</p>
          )}
        </div>
      ) : (
        <p className="animate-blink text-center font-display text-2xl tracking-[0.2em] text-drift">
          {t("lobby.waiting")}
        </p>
      )}
    </div>
  );
}
