"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useEnterRoom } from "@/hooks/use-enter-room";
import { refreshInbox, useInbox, useInboxPolling } from "@/hooks/use-inbox";
import { useProfile } from "@/hooks/use-profile";
import { api } from "@/lib/client/api";
import { displayName } from "@/lib/game/friends";
import { useI18n } from "@/lib/i18n/provider";

const TOASTED_KEY = "deckdive:toasted-invites";

function loadToasted(): Set<number> {
  try {
    const ids = JSON.parse(sessionStorage.getItem(TOASTED_KEY) ?? "[]") as unknown;
    return new Set(Array.isArray(ids) ? ids.filter((id): id is number => typeof id === "number") : []);
  } catch {
    return new Set();
  }
}

function saveToasted(ids: Set<number>) {
  try {
    sessionStorage.setItem(TOASTED_KEY, JSON.stringify([...ids].slice(-50)));
  } catch {
    // Private mode: invites may toast again after a reload, nothing worse.
  }
}

interface Seen {
  invites: Set<number>;
  threads: Map<string, number>;
  requests: number;
}

/**
 * Polls the inbox while signed in, and says what came in: a toast to join a
 * room a friend invites you to, a new message, a new request. Also keeps the
 * name and creature friends see in step with the ones you play under.
 */
export function FriendsWatcher({ enabled }: { enabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const enter = useEnterRoom();
  const profile = useProfile();
  const inbox = useInbox();
  const seen = useRef<Seen | null>(null);
  useInboxPolling(enabled);

  useEffect(() => {
    if (!inbox) return;
    const first = seen.current === null;
    const state: Seen = seen.current ?? { invites: loadToasted(), threads: new Map(), requests: inbox.requests };

    for (const invite of inbox.invites) {
      if (invite.read || state.invites.has(invite.id)) continue;
      state.invites.add(invite.id);
      if (pathname === `/room/${invite.room}`) continue;
      const name = displayName(invite.from);
      toast(t("friends.toast.invite", { name }), {
        id: `invite-${invite.id}`,
        description: t("friends.toast.invite.sub", {
          room: invite.room,
          mode: t(invite.mode === "party" ? "mode.party" : "mode.classic"),
        }),
        duration: 20_000,
        action: {
          label: t("friends.join"),
          onClick: () => {
            void api.friends.read(invite.from.code).then(refreshInbox, () => undefined);
            void enter(invite.room);
          },
        },
      });
    }
    saveToasted(state.invites);

    // The first answer is what was waiting already: the badge says it, a toast for each would be noise.
    if (!first && pathname !== "/friends") {
      for (const thread of inbox.threads) {
        if (thread.unread <= (state.threads.get(thread.code) ?? 0)) continue;
        toast(t("friends.toast.message", { name: displayName(thread) }), {
          id: `dm-${thread.code}`,
          action: { label: t("friends.toast.open"), onClick: () => router.push(`/friends?chat=${thread.code}`) },
        });
      }
      if (inbox.requests > state.requests) {
        toast(t("friends.toast.request"), {
          id: "friend-request",
          action: { label: t("friends.toast.see"), onClick: () => router.push("/friends") },
        });
      }
    }
    state.threads = new Map(inbox.threads.map((thread) => [thread.code, thread.unread]));
    state.requests = inbox.requests;
    seen.current = state;
  }, [inbox, pathname, enter, router, t]);

  const serverName = inbox?.me.name;
  const serverAvatar = inbox?.me.avatar;
  const name = profile.name.replace(/\s+/g, " ").trim();
  const avatar = profile.avatar;
  useEffect(() => {
    if (!profile.ready || serverName === undefined || name === "") return;
    if (name === serverName && avatar === serverAvatar) return;
    const timer = setTimeout(() => {
      void api.friends.profile({ name, avatar }).then(refreshInbox, () => undefined);
    }, 1200);
    return () => clearTimeout(timer);
  }, [profile.ready, name, avatar, serverName, serverAvatar]);

  return null;
}
