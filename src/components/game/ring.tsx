import type { PublicPlayer } from "@/lib/game/types";

/** How many divers the inner ring holds before a second one opens around it. */
export const INNER_RING = 12;

/**
 * Where each diver sits around the sleeping mascot, in percent of the arena.
 * You are always at the bottom, facing the room.
 */
export function perches(players: PublicPlayer[], youId: string | null): Map<string, { x: number; y: number }> {
  const at = Math.max(0, players.findIndex((p) => p.id === youId));
  const ordered = [...players.slice(at), ...players.slice(0, at)];
  const inner = ordered.slice(0, INNER_RING);
  const outer = ordered.slice(INNER_RING);
  const seats = new Map<string, { x: number; y: number }>();
  const place = (ring: PublicPlayer[], rx: number, ry: number, turn: number) => {
    ring.forEach((player, index) => {
      const angle = Math.PI / 2 + turn + (index / ring.length) * Math.PI * 2;
      seats.set(player.id, { x: 50 + Math.cos(angle) * rx, y: 50 + Math.sin(angle) * ry });
    });
  };
  place(inner, outer.length > 0 ? 25 : 36, outer.length > 0 ? 24 : 36, 0);
  place(outer, 45, 44, Math.PI / Math.max(1, outer.length));
  return seats;
}

/** The rock a diver waits on. */
export function Rock({ wide }: { wide: boolean }) {
  return (
    <svg
      aria-hidden
      width={wide ? 64 : 48}
      height={wide ? 28 : 21}
      viewBox="0 0 16 7"
      shapeRendering="crispEdges"
      className="-mt-2"
    >
      <rect x="3" y="0" width="10" height="1" fill="#1b3050" />
      <rect x="1" y="1" width="14" height="2" fill="#16284a" />
      <rect x="0" y="3" width="16" height="2" fill="#101d38" />
      <rect x="1" y="5" width="14" height="1" fill="#0b1630" />
      <rect x="3" y="6" width="10" height="1" fill="#081127" />
      <rect x="4" y="1" width="5" height="1" fill="#27416b" />
    </svg>
  );
}
