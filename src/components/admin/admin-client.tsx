"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCwIcon, SearchIcon } from "lucide-react";
import { ProBadge } from "@/components/account/account-client";
import { Sprite } from "@/components/sea/sprite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useScene } from "@/hooks/use-scene";
import { api, ApiError } from "@/lib/client/api";
import type { AdminOverview, AdminRoom, AdminUser } from "@/lib/game/admin";
import { cn } from "@/lib/utils";

const REFRESH_MS = 15_000;

type Load = { status: "loading" } | { status: "ready"; data: AdminOverview } | { status: "error"; code: string };
type Filter = "all" | "online" | "pro";

const PROVIDERS: Record<string, string> = { google: "Google", microsoft: "Microsoft" };
const PHASES: Record<string, string> = {
  lobby: "Salle d'attente",
  countdown: "Départ",
  question: "En jeu",
  reveal: "En jeu",
  finished: "Terminée",
};

function ago(ms: number | null, now: number): string {
  if (ms === null) return "Jamais";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "À l'instant";
  if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `Il y a ${Math.floor(s / 3600)} h`;
  if (s < 30 * 86_400) return `Il y a ${Math.floor(s / 86_400)} j`;
  return new Date(ms).toLocaleDateString("fr-FR", { dateStyle: "medium" });
}

function day(ms: number): string {
  return new Date(ms).toLocaleDateString("fr-FR", { dateStyle: "medium" });
}

function place(user: AdminUser): string {
  return [user.lastCity, user.lastCountry].filter(Boolean).join(", ");
}

function methods(user: AdminUser): string {
  return ["Email", ...user.providers.map((p) => PROVIDERS[p] ?? p)].join(" · ");
}

function Tile({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="panel flex flex-col gap-1 px-4 py-3">
      <span className="font-display text-base leading-none tracking-[0.16em] text-drift uppercase">{label}</span>
      <span className={cn("font-display text-4xl leading-none tabular-nums", accent)}>{value.toLocaleString("fr-FR")}</span>
    </div>
  );
}

function Dot({ online }: { online: boolean }) {
  return (
    <span
      title={online ? "En ligne" : "Hors ligne"}
      className={cn("inline-block size-2.5 shrink-0", online ? "bg-kelp shadow-[0_0_8px_rgb(80_220_140/0.8)]" : "bg-drift/40")}
    />
  );
}

function Plan({ user }: { user: AdminUser }) {
  return user.plan === "pro" ? (
    <ProBadge />
  ) : (
    <span className="font-display text-base tracking-[0.14em] text-drift uppercase">Gratuit</span>
  );
}

function Where({ user }: { user: AdminUser }) {
  if (!user.lastIp) return <span className="text-drift/70">Pas encore relevée</span>;
  return (
    <span className="flex flex-col">
      <span className="font-mono text-sm break-all text-foam select-all">{user.lastIp}</span>
      {place(user) && <span className="text-drift">{place(user)}</span>}
    </span>
  );
}

function UserTable({ users, now }: { users: AdminUser[]; now: number }) {
  return (
    <div className="panel hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-left font-display text-lg">
        <thead>
          <tr className="text-base tracking-[0.14em] text-drift uppercase">
            <th className="px-4 py-3 font-normal">Compte</th>
            <th className="px-4 py-3 font-normal">Plan</th>
            <th className="px-4 py-3 font-normal">Connexion</th>
            <th className="px-4 py-3 font-normal">Dernière IP</th>
            <th className="px-4 py-3 font-normal">Vu</th>
            <th className="px-4 py-3 font-normal">Inscrit</th>
            <th className="px-4 py-3 text-right font-normal">Plongées 7 j</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} data-testid="admin-user" className="border-t border-foam/10 align-top">
              <td className="px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <span className="pt-2">
                    <Dot online={user.online} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-foam">{user.name || "Sans nom"}</span>
                    <span className="break-all text-drift select-all">{user.email}</span>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3">
                <Plan user={user} />
              </td>
              <td className="px-4 py-3 text-drift">{methods(user)}</td>
              <td className="px-4 py-3">
                <Where user={user} />
              </td>
              <td className={cn("px-4 py-3 whitespace-nowrap", user.online ? "text-kelp" : "text-drift")}>
                {user.online ? "En ligne" : ago(user.lastSeenAt, now)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-drift">{day(user.createdAt)}</td>
              <td className="px-4 py-3 text-right text-foam tabular-nums">{user.dives}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UserCards({ users, now }: { users: AdminUser[]; now: number }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {users.map((user) => (
        <li key={user.id} data-testid="admin-user-card" className="panel flex flex-col gap-2 p-4 font-display text-lg">
          <div className="flex items-center gap-2.5">
            <Dot online={user.online} />
            <span className="min-w-0 flex-1 truncate text-foam">{user.name || "Sans nom"}</span>
            <Plan user={user} />
          </div>
          <span className="break-all text-drift select-all">{user.email}</span>
          <Where user={user} />
          <span className="text-drift">
            {methods(user)} · {user.online ? "en ligne" : ago(user.lastSeenAt, now).toLowerCase()} · {user.dives} plongée
            {user.dives > 1 ? "s" : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

function RoomCard({ room, now }: { room: AdminRoom; now: number }) {
  return (
    <li data-testid="admin-room" className="panel flex flex-col gap-2 p-4 font-display text-lg">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-2xl tracking-[0.2em] text-gold">{room.code}</span>
        <span className="border border-foam/25 px-2 leading-[22px] text-drift">
          {room.daily ? "Plongée du jour" : room.mode === "party" ? "Lantern Party" : "Classique"}
        </span>
        <span className="text-drift">{PHASES[room.phase] ?? room.phase}</span>
        <span className="ml-auto text-drift">{ago(room.createdAt, now)}</span>
      </div>
      {room.decks.length > 0 && <p className="line-clamp-2 text-drift">{room.decks.join(" · ")}</p>}
      <p className="text-foam">
        {room.players.length} joueur{room.players.length > 1 ? "s" : ""} : {room.players.join(", ")}
      </p>
      <p className="text-drift">{room.owner ? `Ouverte par ${room.owner}` : "Ouverte sans compte"}</p>
    </li>
  );
}

/** The owner's view of the site: accounts, where they connect from, and the rooms being played. */
export function AdminClient() {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState(false);
  useScene({ waterline: "-45vh", depth: 0.2 });

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      setBusy(true);
      try {
        const data = await api.adminOverview(signal);
        setLoad({ status: "ready", data });
      } catch (error) {
        if (signal?.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/login?next=/admin");
          return;
        }
        setLoad((prev) =>
          prev.status === "ready" && !(error instanceof ApiError && error.status === 404)
            ? prev
            : { status: "error", code: error instanceof ApiError ? error.code : "network" },
        );
      } finally {
        setBusy(false);
      }
    },
    [router],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(controller.signal);
    }, REFRESH_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh]);

  const users = useMemo(() => {
    if (load.status !== "ready") return [];
    const needle = query.trim().toLowerCase();
    return load.data.users.filter((user) => {
      if (filter === "online" && !user.online) return false;
      if (filter === "pro" && user.plan !== "pro") return false;
      if (needle === "") return true;
      return [user.email, user.name, user.lastIp, user.lastCity, user.lastCountry, user.friendCode]
        .filter((v): v is string => typeof v === "string")
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [load, query, filter]);

  if (load.status === "loading") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="turtle" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">Chargement</p>
      </div>
    );
  }

  if (load.status === "error") {
    const missing = load.code === "not_found";
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <Sprite id="crab" size={64} />
        <p className="font-display text-2xl text-foam">
          {missing ? "Cette page n'existe pas." : "Impossible de charger le tableau de bord."}
        </p>
        {!missing && (
          <Button variant="outline" onClick={() => void refresh()}>
            <RotateCwIcon className="size-4" />
            Réessayer
          </Button>
        )}
      </div>
    );
  }

  const { data } = load;
  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: `Tous (${data.users.length})` },
    { id: "online", label: `En ligne (${data.stats.online})` },
    { id: "pro", label: `Pro (${data.stats.pro})` },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pt-16 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1 pr-14 sm:pr-0">
          <h1 className="glitch glitch-sm text-4xl tracking-[0.08em] uppercase sm:text-5xl">Tableau de bord</h1>
          <p className="font-display text-lg text-drift">
            Mis à jour à {new Date(data.now).toLocaleTimeString("fr-FR", { timeStyle: "medium" })}, toutes les 15 secondes.
          </p>
        </div>
        <Button variant="outline" disabled={busy} onClick={() => void refresh()} data-testid="admin-refresh">
          <RotateCwIcon className={cn("size-4", busy && "animate-spin")} />
          Actualiser
        </Button>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="admin-stats">
        <Tile label="Comptes" value={data.stats.accounts} accent="text-foam" />
        <Tile label="En ligne" value={data.stats.online} accent="text-kelp" />
        <Tile label="Pro" value={data.stats.pro} accent="text-gold" />
        <Tile label="Nouveaux 24 h" value={data.stats.newToday} accent="text-foam" />
        <Tile label="En partie" value={data.stats.diving} accent="text-foam" />
        <Tile label="Parties" value={data.stats.liveRooms} accent="text-foam" />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="pane-title">Comptes</h2>
          <div className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant={filter === f.id ? "default" : "outline"}
                onClick={() => setFilter(f.id)}
                data-testid={`admin-filter-${f.id}`}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>
        <label className="relative block">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-drift" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher un email, un nom, une IP, une ville…"
            className="pl-9"
            aria-label="Chercher un compte"
            data-testid="admin-search"
          />
        </label>
        {users.length === 0 ? (
          <p className="panel px-4 py-6 text-center font-display text-lg text-drift">
            {data.users.length === 0 ? "Aucun compte pour l'instant." : "Aucun compte ne correspond."}
          </p>
        ) : (
          <>
            <UserTable users={users} now={data.now} />
            <UserCards users={users} now={data.now} />
          </>
        )}
        <p className="font-display text-base text-drift/80">
          L&apos;IP est celle de la dernière visite d&apos;un compte connecté. Les joueurs sans compte n&apos;apparaissent que
          dans les parties.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="pane-title">Parties en cours</h2>
        {data.rooms.length === 0 ? (
          <p className="panel px-4 py-6 text-center font-display text-lg text-drift">Personne ne joue en ce moment.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.rooms.map((room) => (
              <RoomCard key={room.code} room={room} now={data.now} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
