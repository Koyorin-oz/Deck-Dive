"use client";

import { Sprite } from "@/components/sea/sprite";
import { TRENCH_DEPTH_M, ZONES } from "@/lib/game/constants";
import type { PublicPlayer } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/** Square-root scale: the sunlit 200 m would otherwise be a sliver of the ruler. */
function position(depth: number): number {
  return Math.sqrt(Math.min(1, Math.max(0, depth / TRENCH_DEPTH_M)));
}

const MAX_LANES = 3;
const TICKS = Array.from({ length: 31 }, (_, i) => i / 30);

/** Staggers the other divers sideways so that neighbours in depth do not hide each other. */
function lanes(players: PublicPlayer[]): Map<string, number> {
  // Sorted by id, not by rank: a diver keeps their lane for the whole dive.
  const ids = players.map((p) => p.id).sort();
  return new Map(ids.map((id, index) => [id, index % MAX_LANES]));
}

interface DepthGaugeProps {
  players: PublicPlayer[];
  youId: string | null;
  className?: string;
}

/** The ruler on the right edge of a dive: every diver at their depth, zone by zone. */
export function DepthGauge({ players, youId, className }: DepthGaugeProps) {
  const { t, n } = useI18n();
  const others = players.filter((p) => p.id !== youId);
  const you = players.find((p) => p.id === youId);
  // With a crowd, name only the leaders.
  const named = new Set(others.length > 6 ? others.slice(0, 2).map((p) => p.id) : others.map((p) => p.id));
  const lane = lanes(others);

  return (
    <aside
      aria-label={t("gauge.title")}
      className={cn("no-print pointer-events-none fixed right-1 z-[5] w-28 sm:right-3", className)}
    >
      <div className="absolute inset-y-0 right-0 w-px bg-line" />
      {TICKS.map((tick) => (
        <span key={tick} className="absolute right-0 h-px w-1.5 bg-line" style={{ top: `${tick * 100}%` }} />
      ))}
      {ZONES.map((zone) => (
        <div
          key={zone.id}
          className="absolute right-0 flex -translate-y-1/2 items-center gap-1.5"
          style={{ top: `${position(zone.from) * 100}%` }}
        >
          <span className="font-display text-xs leading-none whitespace-nowrap text-drift/80 max-sm:hidden">
            {n(zone.from)}m
          </span>
          <span className="h-px w-3 bg-drift/70" />
        </div>
      ))}
      <div className="absolute right-0 bottom-0 flex translate-y-1/2 items-center gap-1.5">
        <span className="font-display text-xs leading-none whitespace-nowrap text-gold max-sm:hidden">
          {n(TRENCH_DEPTH_M)}m
        </span>
        <span className="h-0.5 w-3 bg-gold" />
      </div>

      <ul>
        {others.map((player) => (
          <li
            key={player.id}
            className={cn(
              "absolute right-[calc(22px+var(--lane)*20px)] z-10 flex -translate-y-1/2 items-center gap-1 transition-[top] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] sm:right-[calc(60px+var(--lane)*22px)]",
              !player.connected && "opacity-40",
            )}
            style={{ top: `${position(player.depth) * 100}%`, "--lane": lane.get(player.id) ?? 0 } as React.CSSProperties}
          >
            {named.has(player.id) && (
              <span className="max-w-16 truncate bg-abyss/70 px-1 font-display text-xs leading-tight text-foam/90 max-md:hidden">
                {player.name}
              </span>
            )}
            <Sprite id={player.avatar} size={18} />
          </li>
        ))}
        {you && (
          <li
            className="absolute right-0 z-20 flex -translate-y-1/2 items-center gap-1 transition-[top] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ top: `${position(you.depth) * 100}%` }}
          >
            <span className="bg-abyss/85 px-1 font-display text-xs leading-none tracking-[0.12em] text-coral uppercase">
              {t("lobby.you")}
            </span>
            <span className="h-px w-5 bg-coral" />
            <span className="size-0 border-y-4 border-r-[6px] border-y-transparent border-r-coral" />
          </li>
        )}
      </ul>
    </aside>
  );
}
