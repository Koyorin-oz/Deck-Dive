"use client";

import { Sprite } from "@/components/sea/sprite";
import type { AvatarId } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/** A square light, the pixel way: green when the friend is around. */
export function PresenceDot({ online, className }: { online: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <span
      role="img"
      aria-label={t(online ? "friends.online" : "friends.offline")}
      data-online={online}
      className={cn(
        "inline-block size-2.5 shrink-0 shadow-[0_0_0_2px_var(--color-abyss)]",
        online ? "bg-kelp shadow-[0_0_0_2px_var(--color-abyss),0_0_8px_rgb(93_255_176/0.7)]" : "bg-drift/40",
        className,
      )}
    />
  );
}

/** A friend's creature with their presence light in the corner. */
export function FriendAvatar({ avatar, online, size = 36 }: { avatar: AvatarId; online?: boolean; size?: number }) {
  return (
    <span className="relative inline-flex shrink-0">
      <Sprite id={avatar} size={size} />
      {online !== undefined && <PresenceDot online={online} className="absolute -right-0.5 -bottom-0.5" />}
    </span>
  );
}

/** A count in a coral notch: unread messages, requests. */
export function CountBadge({
  value,
  className,
  ...props
}: { value: string | number } & Omit<React.ComponentProps<"span">, "children">) {
  return (
    <span
      {...props}
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center bg-coral px-1 font-display text-sm leading-none text-abyss tabular-nums",
        className,
      )}
    >
      {value}
    </span>
  );
}
