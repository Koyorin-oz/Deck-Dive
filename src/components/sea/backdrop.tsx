import { mulberry32 } from "@/lib/game/pick";

/**
 * The water behind every screen: a gradient that darkens with `--depth`,
 * drifting marine snow and a few rising bubbles. Positions come from a
 * seeded generator so server and client render the same markup.
 */

const random = mulberry32(20261208);

const SNOW = Array.from({ length: 34 }, () => ({
  left: `${(random() * 100).toFixed(2)}%`,
  size: random() < 0.25 ? 3 : 2,
  duration: `${(14 + random() * 22).toFixed(1)}s`,
  delay: `${(-random() * 30).toFixed(1)}s`,
  opacity: Number((0.12 + random() * 0.3).toFixed(2)),
}));

const BUBBLES = Array.from({ length: 9 }, () => ({
  left: `${(4 + random() * 92).toFixed(2)}%`,
  size: 4 + Math.floor(random() * 3) * 2,
  duration: `${(8 + random() * 9).toFixed(1)}s`,
  delay: `${(-random() * 16).toFixed(1)}s`,
}));

export function Backdrop() {
  return (
    <div aria-hidden className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in oklab, #16407a calc((1 - var(--depth)) * 100%), #050a14) 0%, color-mix(in oklab, #0c2247 calc((1 - var(--depth)) * 100%), #050a14) 38%, #050a14 100%)",
          transition: "background 1.2s ease",
        }}
      />
      {/* Shafts of surface light, gone by the midnight zone. */}
      <div
        className="absolute inset-x-0 top-0 h-[70vh]"
        style={{
          opacity: "calc((1 - var(--depth)) * 0.5)",
          background:
            "repeating-linear-gradient(100deg, transparent 0 9%, rgb(120 200 255 / 0.07) 9% 12%, transparent 12% 21%, rgb(120 200 255 / 0.05) 21% 22%)",
          maskImage: "linear-gradient(180deg, black, transparent)",
          transition: "opacity 1.2s ease",
        }}
      />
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
          className="animate-rise absolute bottom-[-20px] border-2 border-lumen/50"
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
  );
}
