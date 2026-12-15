"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useProfile } from "@/hooks/use-profile";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import { sfx } from "@/lib/client/sound";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Goes into a room from an invite: takes a seat straight away under the
 * remembered name, or lets the room ask for one.
 */
export function useEnterRoom(): (room: string) => Promise<void> {
  const router = useRouter();
  const { t } = useI18n();
  const { name, avatar } = useProfile();
  return useCallback(
    async (room: string) => {
      const trimmed = name.trim();
      if (credentialsStore(room).get() || trimmed === "") {
        router.push(`/room/${room}`);
        return;
      }
      try {
        const seat = await api.join(room, { name: trimmed, avatar });
        credentialsStore(room).set({ playerId: seat.playerId, token: seat.token });
        sfx.join();
        router.push(`/room/${room}`);
      } catch (error) {
        toast.error(t(errorKey(error)));
      }
    },
    [avatar, name, router, t],
  );
}
