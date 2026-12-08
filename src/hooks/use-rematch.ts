"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, credentialsStore, errorKey } from "@/lib/client/api";
import type { PublicPlayer } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";

/** What a finished room offers: the host opens the next one, everyone else follows into it. */
export function useRematch(code: string, token: string, me: PublicPlayer | undefined) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function rematch() {
    setPending(true);
    try {
      const seat = await api.rematch(code, token);
      credentialsStore(seat.code).set({ playerId: seat.playerId, token: seat.token });
      router.push(`/room/${seat.code}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  async function joinNext(nextCode: string) {
    if (!me) return;
    setPending(true);
    try {
      if (!credentialsStore(nextCode).get()) {
        const seat = await api.join(nextCode, { name: me.name, avatar: me.avatar });
        credentialsStore(nextCode).set({ playerId: seat.playerId, token: seat.token });
      }
      router.push(`/room/${nextCode}`);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  return { pending, rematch, joinNext };
}
