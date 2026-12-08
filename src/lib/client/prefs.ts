"use client";

import type { AvatarId } from "@/lib/game/types";
import { localStore } from "./local-store";

export interface Profile {
  name: string;
  avatar: AvatarId;
}

/** Nickname and creature, remembered from one dive to the next. */
export const profileStore = localStore<Profile>("deckdive:profile");

/** `false` when the player muted the game; unset means sound on. */
export const soundStore = localStore<boolean>("deckdive:sound");
