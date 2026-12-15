import type { Plan } from "./plans";
import type { GameMode, Phase } from "./types";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  /** Sign-in providers linked to the account besides email: google, microsoft. */
  providers: string[];
  friendCode: string | null;
  createdAt: number;
  lastSeenAt: number | null;
  online: boolean;
  lastIp: string | null;
  lastCountry: string | null;
  lastCity: string | null;
  /** Dives the account opened in the last 7 days: rooms are deleted after that. */
  dives: number;
}

export interface AdminRoom {
  code: string;
  mode: GameMode;
  phase: Phase;
  daily: boolean;
  decks: string[];
  createdAt: number;
  /** Email of the account that opened it, or null for a guest. */
  owner: string | null;
  /** Nicknames of the divers connected right now. */
  players: string[];
}

export interface AdminOverview {
  now: number;
  stats: {
    accounts: number;
    pro: number;
    online: number;
    newToday: number;
    /** Divers connected to a room right now, guests included. */
    diving: number;
    liveRooms: number;
  };
  users: AdminUser[];
  rooms: AdminRoom[];
}
