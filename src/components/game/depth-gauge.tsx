"use client";

import { Sprite } from "@/components/sea/sprite";
import { TRENCH_DEPTH_M, ZONES } from "@/lib/game/constants";
import type { PublicPlayer } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/** Square-root scale: the sunlit 200 m would otherwise be a sliver of the column. */
function position(depth: number): number {
  return Math.sqrt(Math.min(1, Math.max(0, depth / TRENCH_DEPTH_M)));
}

const MAX_LANES = 6;

/** Spreads divers across the column so that neighbours in depth do not hide each other. */
function lanes(players: PublicPlayer[]): Map<string, number> {
  // Sorted by id, not by rank: a diver keeps their lane for the whole dive.
  const ids = players.map((p) => p.id).sort();
  const count = Math.min(MAX_LANES, ids.length);
  return new Map(ids.map((id, index) => [id, count <= 1 ? 58 : 32 + ((index % count) * 52) / (count - 1)]));
}

interface DepthGaugeProps {
  players: PublicPlayer[];
  youId: string | null;
  className?: string;
}

/** The water column: every diver at their depth, zone by zone. */
export function DepthGauge({ players, youId, className }: DepthGaugeProps) {
  const { t, n } = useI18n();
  // With a crowd, name only the leaders and yourself.
  const named = new Set(players.length > 8 ? players.slice(0, 3).map((p) => p.id) : players.map((p) => p.id));
  if (youId) named.add(youId);
  const left = lanes(players);

  return (
    <section
      aria-label={t("gauge.title")}
      className={cn("panel relative flex min-h-[26rem] flex-col overflow-hidden p-0", className)}
    >
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, #14407a 0%, #0c2247 22%, #081530 55%, #050a14 100%)" }}
      />
      <div className="relative mx-3 my-7 flex-1">
        {ZONES.map((zone) => (
          <div
            key={zone.id}
            className="absolute inset-x-0 flex items-center gap-2"
            style={{ top: `${position(zone.from) * 100}%` }}
          >
            <span className="font-display text-sm leading-none tracking-wide whitespace-nowrap text-drift/80 uppercase">
              {n(zone.from)} m · {t(`zone.${zone.id}`)}
            </span>
            <span
              className="h-px flex-1"
              style={{ background: "repeating-linear-gradient(90deg, rgb(142 163 199 / 0.35) 0 4px, transparent 4px 8px)" }}
            />
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 flex translate-y-full items-center gap-2 pt-1">
          <span className="font-display text-sm leading-none tracking-wide whitespace-nowrap text-gold uppercase">
            {n(TRENCH_DEPTH_M)} m
          </span>
          <span className="h-0.5 flex-1 bg-gold/60" />
        </div>

        <ul>
          {players.map((player) => {
            const isYou = player.id === youId;
            return (
              <li
                key={player.id}
                className={cn(
                  "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-[top] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isYou ? "z-20" : "z-10",
                  !player.connected && "opacity-40",
                )}
                style={{ top: `${position(player.depth) * 100}%`, left: `${left.get(player.id)}%` }}
              >
                <Sprite
                  id={player.avatar}
                  size={isYou ? 34 : 26}
                  className={cn(isYou && "drop-shadow-[0_0_6px_var(--color-lumen)]")}
                />
                {named.has(player.id) && (
                  <span
                    className={cn(
                      "max-w-24 truncate px-1 font-display text-sm leading-tight",
                      isYou ? "bg-lumen text-abyss" : "bg-abyss/70 text-foam",
                    )}
                  >
                    {player.name}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
