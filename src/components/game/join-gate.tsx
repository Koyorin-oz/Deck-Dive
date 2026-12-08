"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PlayerFields } from "@/components/create/player-fields";
import { DeckList } from "@/components/game/deck-list";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/use-profile";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** Shown to someone who opened a room link and has no seat in it yet. */
export function JoinGate({ code, state }: { code: string; state: PublicState }) {
  const { t } = useI18n();
  const profile = useProfile();
  const [pending, setPending] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);

  async function join() {
    const name = profile.name.trim();
    if (name === "") {
      setNameMissing(true);
      toast.error(t("create.needName"));
      return;
    }
    setPending(true);
    try {
      const seat = await api.join(code, { name, avatar: profile.avatar });
      sfx.join();
      credentialsStore(code).set({ playerId: seat.playerId, token: seat.token });
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  return (
    <form
      className="mx-auto flex w-full max-w-[880px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6"
      onSubmit={(event) => {
        event.preventDefault();
        void join();
      }}
    >
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="font-display text-xl leading-none tracking-[0.3em] text-lumen uppercase">{t("join.title")}</p>
        <h1 className="glitch glitch-sm text-7xl tracking-[0.14em]">{code}</h1>
      </header>
      <div className="grid items-start gap-7 md:grid-cols-[minmax(0,1fr)_340px]">
        <section className="panel flex flex-col gap-4 p-5">
          <h2 className="pane-title">{t("create.step.you")}</h2>
          <PlayerFields
            name={profile.name}
            avatar={profile.avatar}
            autoFocus
            invalid={nameMissing && profile.name.trim() === ""}
            onName={(name) => {
              setNameMissing(false);
              profile.setName(name);
            }}
            onAvatar={profile.setAvatar}
          />
          <Button type="submit" variant="gold" size="lg" disabled={pending} className="mt-1 h-12 w-full text-xl">
            {t("join.cta")}
          </Button>
        </section>
        <section className="panel p-5">
          <DeckList state={state} />
        </section>
      </div>
    </form>
  );
}
