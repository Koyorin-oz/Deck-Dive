"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api, type Me } from "@/lib/client/api";

// One copy for the whole page: the menu, the create form and the Pro page read the same answer.
let snapshot: Me | null | undefined;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Asks the server again who is signed in: after signing in or out, or a payment. */
export function refreshAccount(): Promise<void> {
  inflight ??= api
    .me()
    .then((me) => {
      snapshot = me;
    })
    .catch(() => {
      snapshot ??= null;
    })
    .finally(() => {
      inflight = null;
      listeners.forEach((listener) => listener());
    });
  return inflight;
}

/** The signed-in account and today's dives: `undefined` while loading, `null` when the server could not say. */
export function useAccount(): Me | null | undefined {
  const me = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => undefined,
  );
  useEffect(() => {
    if (snapshot === undefined) void refreshAccount();
  }, []);
  return me;
}
