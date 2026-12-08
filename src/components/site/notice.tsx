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
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 px-4 py-20 text-center">
      <Sprite id={creature} size={88} className="animate-bob" />
      <h1 className="font-display text-5xl tracking-wide text-foam">{title}</h1>
      <p className="font-display text-2xl leading-snug text-drift">{body}</p>
      {children && <div className="flex flex-wrap justify-center gap-3 pt-2">{children}</div>}
    </div>
  );
}
