"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlayerFields } from "@/components/create/player-fields";
import { FriendAvatar } from "@/components/friends/friend-avatar";
import { Sprite } from "@/components/sea/sprite";
import { Input } from "@/components/ui/input";
import { refreshInbox, useInbox } from "@/hooks/use-inbox";
import { useProfile } from "@/hooks/use-profile";
import { useScene } from "@/hooks/use-scene";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { MAX_PARTY_PLAYERS, normalizeRoomCode, ROOM_CODE_LENGTH } from "@/lib/game/constants";
import { displayName } from "@/lib/game/friends";
import type { PublicRoom } from "@/lib/game/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

const RULES: MessageKey[] = ["party.rules.1", "party.rules.2", "party.rules.3", "party.rules.4"];
const REFRESH_MS = 4000;

type Listing = { status: "loading" } | { status: "ready"; rooms: PublicRoom[] } | { status: "error" };

/** The way into multiplayer: pick who you are, then host, type a code, or walk into a public room. */
export function PartyLobby() {
  const { t } = useI18n();
  const router = useRouter();
  const profile = useProfile();
  const [code, setCode] = useState("");
  const [listing, setListing] = useState<Listing>({ status: "loading" });
  const [joining, setJoining] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);
  const invites = useInbox()?.invites ?? [];
  useScene({ waterline: "-45vh", depth: 0.12, reef: true });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const { rooms } = await api.publicRooms(controller.signal);
        setListing({ status: "ready", rooms });
      } catch {
        if (controller.signal.aborted) return;
        setListing((current) => (current.status === "ready" ? current : { status: "error" }));
      }
      if (!controller.signal.aborted) timer = setTimeout(load, REFRESH_MS);
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  /** Takes a seat straight away when the diver has a name; the room asks for one otherwise. */
  async function enter(target: string) {
    const name = profile.name.trim();
    if (credentialsStore(target).get() || name === "") {
      if (name === "") setNameMissing(true);
      router.push(`/room/${target}`);
      return;
    }
    setJoining(target);
    try {
      const seat = await api.join(target, { name, avatar: profile.avatar });
      credentialsStore(target).set({ playerId: seat.playerId, token: seat.token });
      sfx.join();
      router.push(`/room/${target}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setJoining(null);
    }
  }

  const complete = code.length === ROOM_CODE_LENGTH;

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <h1 className="glitch glitch-sm text-6xl max-sm:text-5xl">LANTERN PARTY</h1>
        <p className="glow-lumen font-display text-xl leading-none tracking-[0.24em] text-lumen uppercase max-sm:text-lg max-sm:tracking-[0.12em]">
          {t("party.tagline")}
        </p>
      </header>

      <div className="grid items-start gap-7 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-7">
          <section className="panel flex flex-col gap-4 p-5">
            <h2 className="pane-title">{t("party.who")}</h2>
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

          <section className="panel flex flex-col gap-3 p-5">
            <h2 className="pane-title">{t("party.join")}</h2>
            <form
              className="flex gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (complete) void enter(code);
              }}
            >
              <Input
                aria-label={t("party.join")}
                name="code"
                data-testid="join-code"
                value={code}
                placeholder="KRAKN"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={ROOM_CODE_LENGTH}
                className="h-12 text-center text-3xl tracking-[0.3em] uppercase"
                onChange={(event) => setCode(normalizeRoomCode(event.target.value))}
              />
              <button
                type="submit"
                data-testid="join-submit"
                disabled={!complete || joining !== null}
                className="h-12 shrink-0 cursor-pointer bg-coral px-4 font-display text-xl leading-none tracking-[0.16em] text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_3px_0_2px_#7d1d3c] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
              >
                {t("party.join.cta")}
              </button>
            </form>
          </section>

          {invites.length > 0 && (
            <section data-testid="party-invites" className="panel flex flex-col gap-3 p-5">
              <h2 className="pane-title">{t("party.invites")}</h2>
              <ul className="flex flex-col">
                {invites.map((invite) => (
                  <li key={invite.id} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
                    <FriendAvatar avatar={invite.from.avatar} online={invite.from.online} size={32} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="flex items-baseline gap-2 font-display leading-none">
                        <span className="text-2xl tracking-[0.1em] text-lumen">{invite.room}</span>
                        <span className="min-w-0 truncate text-lg tracking-[0.08em] text-foam uppercase">
                          {displayName(invite.from)}
                        </span>
                      </p>
                      <span className={invite.mode === "party" ? "font-display text-base leading-none text-gold" : "font-display text-base leading-none text-lumen"}>
                        {t(invite.mode === "party" ? "mode.party" : "mode.classic")}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={joining !== null}
                      className="h-9 shrink-0 cursor-pointer bg-coral px-3 font-display text-lg leading-none tracking-[0.14em] whitespace-nowrap text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
                      onClick={() => {
                        void api.friends.read(invite.from.code).then(refreshInbox, () => undefined);
                        void enter(invite.room);
                      }}
                    >
                      {t("friends.join")} <span aria-hidden>▸</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="flex flex-col items-center gap-6 lg:pt-4">
          <div className="flex flex-col items-center">
            <span aria-hidden className="animate-blink -mb-1 ml-16 font-display text-xl leading-none text-drift">
              z
            </span>
            <Sprite id="angler" size={96} className="animate-bob" style={{ animationDuration: "4.6s" }} />
            <span aria-hidden className="mt-1 h-2 w-20 rounded-[50%] bg-abyss/55" />
          </div>

          <section className="panel flex w-full max-w-[460px] flex-col gap-3 p-5">
            <h2 className="pane-title">{t("party.rules.title")}</h2>
            <ol className="flex flex-col gap-1.5 font-display text-lg leading-snug text-foam/90">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-coral">▸</span>
                  {t(rule)}
                </li>
              ))}
            </ol>
          </section>

          <section className="flex w-full max-w-[460px] flex-col gap-3">
            <h2 className="pane-title">{t("party.host")}</h2>
            <Link href="/new#party" data-testid="host-party" className="ring-button h-[60px] w-full text-2xl whitespace-nowrap max-sm:text-xl">
              <span aria-hidden>▼</span>
              {t("party.host.party")}
              <span aria-hidden>▼</span>
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-1">
              <span className="font-display text-base tracking-[0.14em] text-drift uppercase">
                {t("party.host.party.sub", { max: MAX_PARTY_PLAYERS })}
              </span>
              <Link href="/new" className="ghost-button px-3 py-1.5 text-base">
                {t("party.host.classic")} <span aria-hidden>▸</span>
              </Link>
            </div>
          </section>
        </div>

        <section className="panel flex flex-col gap-3 p-5">
          <h2 className="pane-title">{t("party.public")}</h2>
          {listing.status === "loading" && (
            <p className="animate-blink py-6 text-center font-display text-lg tracking-[0.14em] text-drift">
              {t("party.public.loading")}
            </p>
          )}
          {listing.status === "error" && (
            <p className="py-6 text-center font-display text-lg leading-snug text-coral">{t("party.public.error")}</p>
          )}
          {listing.status === "ready" && listing.rooms.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <Sprite id="turtle" size={44} className="animate-bob opacity-80" />
              <p className="font-display text-lg leading-snug text-drift">{t("party.public.empty")}</p>
            </div>
          )}
          {listing.status === "ready" && listing.rooms.length > 0 && (
            <ul data-testid="public-rooms" className="flex flex-col">
              {listing.rooms.map((room) => (
                <li
                  key={room.code}
                  data-code={room.code}
                  className="flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0"
                >
                  <Sprite id={room.host.avatar} size={32} className="shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="flex items-baseline gap-2 font-display leading-none">
                      <span className="text-2xl tracking-[0.1em] text-lumen">{room.code}</span>
                      <span className="min-w-0 truncate text-lg tracking-[0.08em] text-foam uppercase">
                        {room.host.name}
                      </span>
                    </p>
                    <p className="truncate font-display text-base leading-none tracking-[0.04em] text-drift">
                      {t("party.public.lobby", { n: room.players, max: room.max })}
                    </p>
                    <p className="truncate font-display text-base leading-none text-drift/80">
                      <span className={room.mode === "party" ? "text-gold" : "text-lumen"}>
                        {t(room.mode === "party" ? "mode.party" : "mode.classic")}
                      </span>
                      {" · "}
                      {room.decks.join(" · ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={joining !== null || room.players >= room.max}
                    className="h-9 shrink-0 cursor-pointer bg-coral px-3 font-display text-lg leading-none tracking-[0.14em] whitespace-nowrap text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
                    onClick={() => void enter(room.code)}
                  >
                    {t("party.join.cta")} <span aria-hidden>▸</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
