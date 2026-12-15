"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ApiError, api } from "@/lib/client/api";
import { INBOX_POLL_MS, type Inbox } from "@/lib/game/friends";

// One poll for the whole page: the chip, the menu, the friends page and the toasts read the same answer.
let snapshot: Inbox | null | undefined;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(next: Inbox | null) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

/** Asks for the inbox now: after sending, accepting or reading something. */
export function refreshInbox(): Promise<void> {
  inflight ??= api.friends
    .inbox()
    .then(publish)
    .catch((error: unknown) => {
      // Signed out: nothing to show. A dropped connection keeps the last answer.
      if (error instanceof ApiError && error.status === 401) publish(null);
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** The inbox of the signed-in account: `undefined` until the first answer, `null` when signed out. */
export function useInbox(): Inbox | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => undefined,
  );
}

/**
 * Keeps the inbox fresh while the tab is in view, which also keeps the account
 * shown online to its friends. Mounted once, by the corner chrome.
 */
export function useInboxPolling(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      if (snapshot !== undefined) publish(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") await refreshInbox();
      if (!stopped) timer = setTimeout(tick, INBOX_POLL_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled]);
}
