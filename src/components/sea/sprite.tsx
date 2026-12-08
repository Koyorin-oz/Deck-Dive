import type { AvatarId } from "@/lib/game/types";

/**
 * Pixel creatures, drawn as character grids and rendered as SVG rects:
 * crisp at any size, no image files.
 *   . empty   a body   b shade   c highlight   w white   k dark   y glow
 */
interface SpriteDef {
  rows: string[];
  colors: { a: string; b: string; c: string };
}

const SPRITES: Record<AvatarId, SpriteDef> = {
  jelly: {
    colors: { a: "#ff7bac", b: "#d14d86", c: "#ffc7dc" },
    rows: [
      "...aaaaaa...",
      "..aaccccaa..",
      ".aaccaaaaaa.",
      ".acaaaaaaaa.",
      "aaaaaaaaaaaa",
      "aawkaaaawkaa",
      "aaaaaaaaaaaa",
      ".bbabbabbab.",
      ".b.b.bb.b.b.",
      ".b.b.bb.b.b.",
      "...b.b..b...",
      "...b....b...",
    ],
  },
  crab: {
    colors: { a: "#ff7a45", b: "#c4491c", c: "#ffb794" },
    rows: [
      "............",
      "aa........aa",
      "a.a......a.a",
      "aa..w..w..aa",
      ".a..k..k..a.",
      ".aaaaaaaaaa.",
      "aaccaaaaaaaa",
      "aacaaaaaaaaa",
      "aaaabbbbaaaa",
      ".aaaaaaaaaa.",
      "b.b.b..b.b.b",
      "b..b....b..b",
    ],
  },
  octo: {
    colors: { a: "#a98bff", b: "#6f4fd1", c: "#dcd0ff" },
    rows: [
      "...aaaaaa...",
      "..aaccaaaa..",
      ".aacaaaaaaa.",
      ".aaaaaaaaaa.",
      ".awwaaaawwa.",
      ".awkaaaawka.",
      ".aaaaaaaaaa.",
      ".aaabbbbaaa.",
      "..aaaaaaaa..",
      "aa.aa..aa.aa",
      "a..a....a..a",
      "............",
    ],
  },
  fish: {
    colors: { a: "#ffa630", b: "#e0661a", c: "#ffd699" },
    rows: [
      "............",
      "......bbb...",
      "....aaaaaa..",
      "b..aawaaaaa.",
      "bb.aawaawkaa",
      "bbaaawaaaaaa",
      "bbaaawaaaaaa",
      "bb.aawaaaaa.",
      "b..aawaaaa..",
      "....aaaaa...",
      "......bb....",
      "............",
    ],
  },
  turtle: {
    colors: { a: "#8fe39a", b: "#2f9e6b", c: "#b9f5ae" },
    rows: [
      "............",
      "............",
      "...bbbbb....",
      "..bcbbcbb...",
      ".bbcbbcbb.aa",
      ".bcbbcbbbaka",
      ".bbbbbbbbaaa",
      "..aaaaaaa...",
      ".aa.....aa..",
      "aa......aa..",
      "............",
      "............",
    ],
  },
  star: {
    colors: { a: "#ffd166", b: "#c9962b", c: "#ffecb3" },
    rows: [
      ".....aa.....",
      ".....aa.....",
      "....acaa....",
      "aaaaacaaaaaa",
      ".aaaaaaaaaa.",
      "..awkaawka..",
      "..aaaaaaaa..",
      "..aaabbaaa..",
      ".aaaaaaaaaa.",
      ".aaaa..aaaa.",
      "aaa......aaa",
      "aa........aa",
    ],
  },
  angler: {
    colors: { a: "#4aa3df", b: "#1f5a99", c: "#a6dbff" },
    rows: [
      "....bbbb....",
      "...b....b...",
      "...b....yy..",
      "..aaaaa.yy..",
      ".aacaaaaa...",
      "baaaaawkaa..",
      "bbaaaaaaaaa.",
      "baaaawwwwwa.",
      ".aaaaakkkka.",
      "..aaaawwwa..",
      "...aaaaa....",
      "............",
    ],
  },
  squid: {
    colors: { a: "#ff6b6b", b: "#c23b4a", c: "#ffb9b0" },
    rows: [
      ".....aa.....",
      "....aaaa....",
      "...aacaaa...",
      "..aacaaaaa..",
      ".aaaaaaaaaa.",
      "..aaaaaaaa..",
      "..awkaawka..",
      "..aaaaaaaa..",
      "..b.baab.b..",
      "..b.b..b.b..",
      ".b..b..b..b.",
      ".b........b.",
    ],
  },
};

const FIXED: Record<string, string> = { w: "#ffffff", k: "#0b1020", y: "#fff27a" };

export function avatarColor(id: AvatarId): string {
  return SPRITES[id].colors.a;
}

interface SpriteProps {
  id: AvatarId;
  /** Rendered width and height in CSS pixels. */
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

export function Sprite({ id, size = 48, className, style, title }: SpriteProps) {
  const def = SPRITES[id] ?? SPRITES.jelly;
  const rects: React.ReactNode[] = [];
  def.rows.forEach((row, y) => {
    // Horizontal runs of one colour become a single rect.
    let x = 0;
    while (x < row.length) {
      const cell = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === cell) end++;
      if (cell !== ".") {
        const fill = FIXED[cell] ?? def.colors[cell as "a" | "b" | "c"];
        rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={fill} />);
      }
      x = end;
    }
  });
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
}
