import { mulberry32 } from "@/lib/game/pick";

/**
 * The world behind every screen: a sky with a boat on it, and the sea under
 * the boat. Three CSS variables move it: `--waterline` puts the surface on
 * screen (or far above it), `--depth` darkens the water and `--reef` shows
 * the reef a party gathers in. Positions come from a seeded generator so
 * server and client render the same markup.
 */

const random = mulberry32(20261208);
const between = (min: number, max: number) => min + random() * (max - min);

/** Pixel art as rectangles on a grid: [x, y, width, height, colour]. */
type Block = [number, number, number, number, string];

function Pixels({ blocks, cell, width, height, className, style }: {
  blocks: Block[];
  cell: number;
  width: number;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={width * cell}
      height={height * cell}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={className}
      style={style}
    >
      {blocks.map(([x, y, w, h, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}

const HULL = "#12203a";
const BOAT: Block[] = [
  [12, 0, 1, 10, HULL],
  [8, 1, 4, 1, "#ff5d8f"],
  [7, 2, 5, 1, "#ff5d8f"],
  [8, 3, 4, 1, "#ff5d8f"],
  [8, 7, 10, 1, HULL],
  [9, 8, 8, 3, HULL],
  [10, 9, 1, 1, "#4de3ff"],
  [13, 9, 1, 1, "#4de3ff"],
  [22, 9, 4, 1, HULL],
  [21, 10, 5, 1, HULL],
  [1, 11, 25, 1, HULL],
  [0, 10, 3, 1, HULL],
  [2, 12, 22, 2, HULL],
  [3, 14, 19, 1, HULL],
];

const CLOUD_A: Block[] = [
  [6, 0, 8, 1, "#ffffff"],
  [4, 1, 14, 1, "#ffffff"],
  [2, 2, 20, 1, "#ffffff"],
  [0, 3, 26, 2, "#ffffff"],
  [1, 5, 24, 1, "#e3f1f8"],
];
const CLOUD_B: Block[] = [
  [8, 0, 6, 1, "#ffffff"],
  [5, 1, 12, 1, "#ffffff"],
  [14, 1, 8, 1, "#ffffff"],
  [2, 2, 24, 1, "#ffffff"],
  [0, 3, 30, 1, "#ffffff"],
  [1, 4, 27, 1, "#e3f1f8"],
];
const SUN: Block[] = [
  [3, 0, 6, 1, "#ffd166"],
  [1, 1, 10, 2, "#ffd166"],
  [0, 3, 12, 6, "#ffd166"],
  [1, 9, 10, 2, "#ffd166"],
  [3, 11, 6, 1, "#ffd166"],
  [3, 2, 4, 1, "#ffe6a3"],
  [2, 3, 2, 3, "#ffe6a3"],
];
const FISH: Block[] = [
  [0, 0, 1, 1, "#081527"],
  [0, 2, 1, 1, "#081527"],
  [1, 1, 1, 1, "#081527"],
  [2, 0, 4, 3, "#081527"],
  [6, 1, 1, 1, "#081527"],
];

const CLOUDS = [
  { blocks: CLOUD_A, left: "3%", bottom: "44vh", cell: 8, duration: 46 },
  { blocks: CLOUD_B, left: "34%", bottom: "36vh", cell: 6, duration: 60 },
  { blocks: CLOUD_A, left: "84%", bottom: "27vh", cell: 7, duration: 52 },
  { blocks: CLOUD_B, left: "-5%", bottom: "24vh", cell: 6, duration: 70 },
  { blocks: CLOUD_B, left: "55%", bottom: "47vh", cell: 8, duration: 58 },
  { blocks: CLOUD_A, left: "62%", bottom: "10vh", cell: 4, duration: 80 },
  { blocks: CLOUD_B, left: "12%", bottom: "8vh", cell: 4, duration: 90 },
];

const SHOAL = Array.from({ length: 12 }, (_, i) => ({
  top: `${between(10, 92).toFixed(1)}vh`,
  cell: random() < 0.25 ? 4 : 3,
  duration: `${between(34, 80).toFixed(0)}s`,
  delay: `${(-between(0, 80)).toFixed(0)}s`,
  back: i % 3 === 0,
}));

const SNOW = Array.from({ length: 30 }, () => ({
  left: `${between(0, 100).toFixed(2)}%`,
  size: random() < 0.25 ? 3 : 2,
  duration: `${between(14, 36).toFixed(1)}s`,
  delay: `${(-between(0, 30)).toFixed(1)}s`,
  opacity: Number(between(0.1, 0.36).toFixed(2)),
}));

const BUBBLES = Array.from({ length: 8 }, () => ({
  left: `${between(4, 96).toFixed(2)}%`,
  size: 4 + Math.floor(random() * 3) * 2,
  duration: `${between(8, 17).toFixed(1)}s`,
  delay: `${(-between(0, 16)).toFixed(1)}s`,
}));

/** A frond of the reef: a stack of blocks that leans one way, then the other. */
function frond(x: number, height: number, lean: number, fill: string): Block[] {
  const blocks: Block[] = [];
  for (let y = 0; y < height; y++) {
    const sway = Math.round(Math.sin(y / 2.4 + lean) * 1.4);
    blocks.push([x + sway, 60 - y, 2, 1, fill]);
    if (y % 3 === 1 && y > 2) blocks.push([x + sway + (y % 2 === 0 ? 2 : -2), 60 - y, 2, 1, fill]);
  }
  return blocks;
}

/** One side of the reef, drawn on a 60 x 60 grid and mirrored for the other side. */
const REEF: Block[] = [
  ...Array.from({ length: 9 }, (_, i) => frond(2 + i * 5 + Math.floor(between(0, 3)), Math.floor(between(18, 52) * (1 - i / 14)), i, i % 2 === 0 ? "#06152c" : "#0a1f3d")).flat(),
  // Boulders and tube sponges at the foot of the fronds.
  [0, 52, 22, 8, "#081a33"],
  [2, 49, 14, 3, "#081a33"],
  [18, 55, 20, 5, "#0a1f3d"],
  [22, 53, 10, 2, "#0a1f3d"],
  [34, 57, 18, 3, "#081a33"],
  [6, 44, 3, 6, "#0d2647"],
  [10, 46, 3, 4, "#0d2647"],
  [26, 49, 3, 5, "#0d2647"],
];

export function Scene() {
  return (
    <div aria-hidden className="scene no-print">
      <div className="scene-sky">
        <Pixels
          blocks={SUN}
          cell={9}
          width={12}
          height={12}
          className="absolute right-[10%] bottom-[42vh] drop-shadow-[0_0_38px_rgb(255_209_102/0.75)] max-sm:right-[6%] max-sm:bottom-[45vh]"
        />
        {CLOUDS.map((cloud, i) => (
          <Pixels
            key={i}
            blocks={cloud.blocks}
            cell={cloud.cell}
            width={30}
            height={6}
            className="absolute opacity-95"
            style={{
              left: cloud.left,
              bottom: cloud.bottom,
              animation: `drift ${cloud.duration}s ease-in-out infinite alternate`,
            }}
          />
        ))}
        {/* Haze where the sky meets the water. */}
        <div className="absolute inset-x-0 bottom-0 h-[14vh] bg-gradient-to-b from-transparent to-white/40" />
      </div>

      <div className="scene-boat">
        <Pixels
          blocks={BOAT}
          cell={5}
          width={26}
          height={15}
          className="animate-float -translate-y-[64px]"
          style={{ animationDuration: "3.4s" }}
        />
      </div>

      <div className="scene-sea">
        <div className="scene-waves" />
        {/* Shafts of surface light, gone a screen further down. */}
        <div
          className="absolute inset-x-0 top-0 h-[90vh]"
          style={{
            background:
              "repeating-linear-gradient(100deg, transparent 0 9%, rgb(140 210 255 / 0.07) 9% 12%, transparent 12% 21%, rgb(140 210 255 / 0.05) 21% 22%)",
            maskImage: "linear-gradient(180deg, black, transparent)",
          }}
        />
        {SHOAL.map((fish, i) => (
          <span
            key={`f${i}`}
            className="scene-fish absolute left-0"
            style={{
              top: fish.top,
              opacity: "calc(0.75 - var(--depth) * 0.5)",
              animation: `${fish.back ? "swim-back" : "swim"} ${fish.duration} linear ${fish.delay} infinite`,
            }}
          >
            <Pixels blocks={FISH} cell={fish.cell} width={7} height={3} />
          </span>
        ))}
        {SNOW.map((flake, i) => (
          <span
            key={`s${i}`}
            className="animate-snow absolute top-0 bg-foam"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
            }}
          />
        ))}
        {BUBBLES.map((bubble, i) => (
          <span
            key={`b${i}`}
            className="animate-rise absolute top-[150vh] border-2 border-lumen/50"
            style={{
              left: bubble.left,
              width: bubble.size,
              height: bubble.size,
              animationDuration: bubble.duration,
              animationDelay: bubble.delay,
            }}
          />
        ))}
      </div>

      <div className="scene-dark" />

      <div className="scene-reef">
        <div
          className="absolute inset-x-[8%] top-[18%] bottom-[10%] rounded-[50%]"
          style={{ background: "radial-gradient(closest-side, rgb(72 126 178 / 0.34), rgb(40 86 140 / 0.2) 62%, transparent)" }}
        />
        <Pixels blocks={REEF} cell={9} width={60} height={61} className="absolute bottom-0 left-0 max-md:opacity-50" />
        <Pixels
          blocks={REEF}
          cell={9}
          width={60}
          height={61}
          className="absolute right-0 bottom-0 -scale-x-100 max-md:opacity-50"
        />
      </div>

    </div>
  );
}
