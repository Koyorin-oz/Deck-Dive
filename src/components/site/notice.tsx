import { Sprite } from "@/components/sea/sprite";
import type { AvatarId } from "@/lib/game/types";

interface NoticeProps {
  creature: AvatarId;
  title: string;
  body: string;
  children?: React.ReactNode;
}

/** A full-screen message: empty, missing and not-allowed states. */
export function Notice({ creature, title, body, children }: NoticeProps) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 px-4 py-24 text-center">
      <Sprite id={creature} size={84} className="animate-bob drop-shadow-[0_0_16px_rgb(77_227_255/0.35)]" />
      <h1 className="glitch glitch-sm text-5xl tracking-[0.08em] uppercase sm:text-6xl">{title}</h1>
      <p className="font-display text-xl leading-snug tracking-[0.04em] text-drift">{body}</p>
      {children && <div className="flex flex-wrap justify-center gap-5 pt-3">{children}</div>}
    </div>
  );
}
