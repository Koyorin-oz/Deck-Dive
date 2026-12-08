"use client";

import { useSyncExternalStore } from "react";

/**
 * A JSON value in localStorage, readable with useSyncExternalStore so the
 * server render and the first client render agree (both see `null`).
 */
export interface LocalStore<T> {
  get: () => T | null;
  set: (value: T | null) => void;
  subscribe: (listener: () => void) => () => void;
}

const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string): T | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return null;
  }
  // Parsed once per stored string: snapshots must be referentially stable.
  const cached = cache.get(key);
  if (cached && cached.raw === raw) return cached.value as T | null;
  let value: T | null = null;
  try {
    value = raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    value = null;
  }
  cache.set(key, { raw, value });
  return value;
}

export function localStore<T>(key: string): LocalStore<T> {
  return {
    get: () => read<T>(key),
    set: (value) => {
      try {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Private mode or a full disk: the value simply does not persist.
      }
      listeners.get(key)?.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      const set = listeners.get(key) ?? new Set();
      listeners.set(key, set);
      set.add(listener);
      const onStorage = (event: StorageEvent) => {
        if (event.key === key) listener();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        set.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}

const HYDRATING = Symbol("hydrating");

/**
 * Returns `undefined` until the browser value is known (server render and
 * hydration), then the stored value or `null`.
 */
export function useLocalStore<T>(store: LocalStore<T>): T | null | undefined {
  const value = useSyncExternalStore<T | null | typeof HYDRATING>(
    store.subscribe,
    store.get,
    () => HYDRATING,
  );
  return value === HYDRATING ? undefined : value;
}
