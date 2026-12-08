"use client";

import { useEffect } from "react";
import { useLocalStore } from "@/lib/client/local-store";
import { profileStore } from "@/lib/client/prefs";
import { AVATARS, MAX_NAME_LENGTH } from "@/lib/game/constants";
import type { AvatarId } from "@/lib/game/types";

/** Nickname and creature, shared by the create and join forms and remembered. */
export function useProfile() {
  const stored = useLocalStore(profileStore);

  useEffect(() => {
    // First visit: hand out a random creature so a room is not all jellyfish.
    if (stored === null) {
      profileStore.set({ name: "", avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] });
    }
  }, [stored]);

  const name = stored?.name ?? "";
  const avatar: AvatarId = stored?.avatar && AVATARS.includes(stored.avatar) ? stored.avatar : "jelly";
  return {
    ready: stored !== undefined,
    name,
    avatar,
    setName: (next: string) => profileStore.set({ name: next.slice(0, MAX_NAME_LENGTH), avatar }),
    setAvatar: (next: AvatarId) => profileStore.set({ name, avatar: next }),
  };
}
