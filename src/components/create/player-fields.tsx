"use client";

import { Sprite } from "@/components/sea/sprite";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AVATARS, MAX_NAME_LENGTH } from "@/lib/game/constants";
import type { AvatarId } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

interface PlayerFieldsProps {
  name: string;
  avatar: AvatarId;
  onName: (name: string) => void;
  onAvatar: (avatar: AvatarId) => void;
  invalid?: boolean;
  autoFocus?: boolean;
}

export function PlayerFields({ name, avatar, onName, onAvatar, invalid, autoFocus }: PlayerFieldsProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="player-name">{t("create.name")}</Label>
        <Input
          id="player-name"
          name="nickname"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          placeholder={t("create.name.placeholder")}
          autoComplete="nickname"
          autoFocus={autoFocus}
          aria-invalid={invalid || undefined}
          onChange={(event) => onName(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label id="player-avatar">{t("create.avatar")}</Label>
        <ToggleGroup
          aria-labelledby="player-avatar"
          value={[avatar]}
          onValueChange={(value) => {
            const next = value[0] as AvatarId | undefined;
            if (next) onAvatar(next);
          }}
          className="grid w-full grid-cols-4 gap-2 sm:grid-cols-8"
        >
          {AVATARS.map((id) => (
            <ToggleGroupItem
              key={id}
              value={id}
              aria-label={t(`avatar.${id}`)}
              title={t(`avatar.${id}`)}
              className="h-16 w-full min-w-0 px-0 aria-pressed:bg-shallow aria-pressed:shadow-[inset_0_0_0_3px_var(--color-lumen)]"
            >
              <Sprite id={id} size={40} />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
}
