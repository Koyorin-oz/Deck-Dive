"use client";

import type {
  AvatarId,
  DeckText,
  Explanation,
  GameMode,
  Generator,
  PublicRoom,
  PublicState,
  ReviewPayload,
  RoomCredentials,
  Verdict,
} from "@/lib/game/types";
import type { AdminOverview } from "@/lib/game/admin";
import type { DirectMessage, FriendsList, Inbox, Person, Relation, Thread } from "@/lib/game/friends";
import type { Plan } from "@/lib/game/plans";
import type { StarterId } from "@/lib/questions/starters/catalog";
import type { Locale, MessageKey } from "@/lib/i18n/messages";
import { localStore, type LocalStore } from "./local-store";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    /** Numbers the server sent with the error, such as the uploads left today. */
    public readonly details: Record<string, number> = {},
  ) {
    super(code);
  }
}

/** Uploads left today, when the server refused a dive for the daily count. */
export function uploadsLeftIn(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.code !== "quota_reached") return null;
  const left = error.details.left;
  return typeof left === "number" && Number.isInteger(left) && left >= 0 ? left : null;
}

/** The message to show for a failed call. */
export function errorKey(error: unknown): MessageKey {
  const code = error instanceof ApiError ? error.code : "network";
  const known: Record<string, MessageKey> = {
    rate_limited: "error.rate_limited",
    too_large: "error.too_large",
    not_enough_text: "error.not_enough_text",
    network: "error.network",
    server_error: "error.server_error",
    not_found: "error.not_found",
    already_started: "error.already_started",
    room_full: "error.room_full",
    bad_request: "error.bad_request",
    not_host: "error.not_host",
    not_player: "error.not_player",
    too_late: "error.too_late",
    no_database: "error.no_database",
    need_players: "error.need_players",
    not_your_turn: "error.not_your_turn",
    slow_down: "error.slow_down",
    already_played: "error.already_played",
    not_revealed: "error.not_revealed",
    need_account: "error.need_account",
    quota_reached: "error.quota_reached",
    pro_only: "error.pro_only",
    email_failed: "error.email_failed",
    link_expired: "error.link_expired",
    billing_unavailable: "error.billing_unavailable",
    friend_not_found: "error.friend_not_found",
    self_friend: "error.self_friend",
    not_friends: "error.not_friends",
    no_request: "error.no_request",
    friends_full: "error.friends_full",
  };
  return known[code] ?? "error.generic";
}

async function request<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; token?: string | null; signal?: AbortSignal } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
        ...(options.token ? { "x-player-token": options.token } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("network", 0);
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || data === null) {
    const details = Object.fromEntries(
      Object.entries((data ?? {}) as Record<string, unknown>).filter((entry): entry is [string, number] => typeof entry[1] === "number"),
    );
    throw new ApiError(data?.error ?? "server_error", response.status, details);
  }
  return data;
}

export interface CreateBody {
  host: { name: string; avatar: AvatarId };
  questionCount: number;
  secondsPerQuestion: number;
  lang: Locale;
  starters?: StarterId[];
  decks?: DeckText[];
  mode?: GameMode;
  lives?: number;
  isPublic?: boolean;
}

export interface Created extends RoomCredentials {
  generator: Generator;
  questionCount: number;
}

export interface AccountInfo {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  proUntil: number | null;
  billing: boolean;
}

export interface Me {
  account: AccountInfo | null;
  /** PowerPoints uploaded today, out of the Free limit; `limit` and `left` are null on Pro. */
  quota: { plan: Plan; used: number; limit: number | null; left: number | null } | null;
  methods: { email: boolean; google: boolean; microsoft: boolean };
  /** Opening a dive takes an account on this deployment. */
  required: boolean;
  /** Pro can be bought here. */
  billing: boolean;
  /** The site owner: the dashboard is open to them. */
  admin: boolean;
}

export const api = {
  config: () => request<{ ai: boolean; provider: string | null; database: boolean }>("/api/config"),
  me: () => request<Me>("/api/auth/me"),
  adminOverview: (signal?: AbortSignal) => request<AdminOverview>("/api/admin/overview", { signal }),
  loginEmail: (body: { email: string; lang: Locale; next?: string }) =>
    request<{ sent: true; devLink: string | null }>("/api/auth/email", { method: "POST", body }),
  verify: (token: string) => request<{ ok: true }>("/api/auth/verify", { method: "POST", body: { token } }),
  logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),
  checkout: (lang: Locale) => request<{ url: string }>("/api/billing/checkout", { method: "POST", body: { lang } }),
  portal: (lang: Locale) => request<{ url: string }>("/api/billing/portal", { method: "POST", body: { lang } }),
  create: (body: CreateBody) => request<Created>("/api/rooms", { method: "POST", body }),
  daily: (body: { host: { name: string; avatar: AvatarId }; lang: Locale; diver: string; day?: number }) =>
    request<RoomCredentials & { day: number }>("/api/daily", { method: "POST", body }),
  state: (code: string, token: string | null, signal?: AbortSignal) =>
    request<PublicState>(`/api/rooms/${code}`, { token, signal }),
  join: (code: string, body: { name: string; avatar: AvatarId }) =>
    request<RoomCredentials>(`/api/rooms/${code}/join`, { method: "POST", body }),
  start: (code: string, token: string) =>
    request<PublicState>(`/api/rooms/${code}/start`, { method: "POST", token }),
  /** Sends an option picked, an answer typed, or a pass on a typed question. */
  answer: (
    code: string,
    token: string,
    qIndex: number,
    submission: { choice: number } | { text: string } | { pass: true },
  ) =>
    request<{ state: PublicState; verdict: Verdict }>(`/api/rooms/${code}/answer`, {
      method: "POST",
      token,
      body: { qIndex, ...submission },
    }),
  /** Party only: shows the room what the lantern's holder is typing. */
  draft: (code: string, token: string, qIndex: number, text: string) =>
    request<{ ok: true }>(`/api/rooms/${code}/draft`, { method: "POST", token, body: { qIndex, text } }),
  chat: (code: string, token: string, text: string) =>
    request<PublicState>(`/api/rooms/${code}/chat`, { method: "POST", token, body: { text } }),
  publicRooms: (signal?: AbortSignal) => request<{ rooms: PublicRoom[] }>("/api/public-rooms", { signal }),
  review: (code: string, token: string) => request<ReviewPayload>(`/api/rooms/${code}/review`, { token }),
  /** Why each of your wrong answers to a question was wrong, once it has been revealed. */
  explain: (code: string, token: string, index: number, lang: Locale) =>
    request<{ items: Explanation[] }>(`/api/rooms/${code}/explain`, { method: "POST", token, body: { index, lang } }),
  rematch: (code: string, token: string) =>
    request<RoomCredentials>(`/api/rooms/${code}/rematch`, { method: "POST", token }),
  friends: {
    list: (signal?: AbortSignal) => request<FriendsList>("/api/friends", { signal }),
    inbox: (signal?: AbortSignal) => request<Inbox>("/api/friends/inbox", { signal }),
    request: (code: string) =>
      request<{ relation: Relation; person: Person }>("/api/friends/request", { method: "POST", body: { code } }),
    respond: (code: string, accept: boolean) =>
      request<{ ok: true }>("/api/friends/respond", { method: "POST", body: { code, accept } }),
    remove: (code: string) => request<{ ok: true }>("/api/friends/remove", { method: "POST", body: { code } }),
    block: (code: string, block: boolean) =>
      request<{ ok: true }>("/api/friends/block", { method: "POST", body: { code, block } }),
    profile: (body: { name: string; avatar: AvatarId }) =>
      request<{ ok: true }>("/api/friends/profile", { method: "POST", body }),
    thread: (code: string, page: { before?: number; after?: number } = {}, signal?: AbortSignal) => {
      const query = new URLSearchParams();
      if (page.before !== undefined) query.set("before", String(page.before));
      if (page.after !== undefined) query.set("after", String(page.after));
      const suffix = query.size > 0 ? `?${query}` : "";
      return request<Thread>(`/api/friends/messages/${code}${suffix}`, { signal });
    },
    send: (code: string, text: string) =>
      request<{ message: DirectMessage }>(`/api/friends/messages/${code}`, { method: "POST", body: { text } }),
    read: (code: string) => request<{ ok: true }>(`/api/friends/messages/${code}/read`, { method: "POST" }),
    /** The seat token proves the inviter sits in the room. */
    invite: (code: string, room: string, token: string) =>
      request<{ sent: boolean }>("/api/friends/invite", { method: "POST", token, body: { code, room } }),
  },
};

export interface StoredCredentials {
  playerId: string;
  token: string;
}

const credentialStores = new Map<string, LocalStore<StoredCredentials>>();

/** The player's seat in a room, kept on this device. */
export function credentialsStore(code: string): LocalStore<StoredCredentials> {
  let store = credentialStores.get(code);
  if (!store) {
    store = localStore<StoredCredentials>(`deckdive:room:${code}`);
    credentialStores.set(code, store);
  }
  return store;
}
