"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, credentialsStore, type StoredCredentials } from "@/lib/client/api";
import { useLocalStore } from "@/lib/client/local-store";
import type { Phase, PublicState } from "@/lib/game/types";

const POLL_MS: Record<Phase, number> = {
  lobby: 1500,
  countdown: 700,
  question: 900,
  reveal: 900,
  finished: 4000,
};

export interface RoomHandle {
  /** `undefined` while the stored seat is being read, `null` when there is none. */
  credentials: StoredCredentials | null | undefined;
  state: PublicState | null;
  /** Server clock minus local clock, in ms. */
  offset: number;
  missing: boolean;
  offline: boolean;
  /** Use a state the server just returned, without waiting for the next poll. */
  apply: (state: PublicState) => void;
}

/**
 * Keeps a room in sync by polling. The server has no timers: a poll is also
 * what moves the game forward, so one is scheduled right at each deadline.
 */
export function useRoom(code: string): RoomHandle {
  const credentials = useLocalStore(credentialsStore(code));
  const token = credentials?.token ?? null;
  const [state, setState] = useState<PublicState | null>(null);
  const [offset, setOffset] = useState(0);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const latest = useRef<PublicState | null>(null);
  const offsetRef = useRef(0);

  const apply = useCallback((next: PublicState) => {
    latest.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    if (credentials === undefined) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const schedule = () => {
      const current = latest.current;
      let delay = current ? POLL_MS[current.phase] : 1000;
      // A lantern changes hands at any moment: a party asks more often.
      if (current?.mode === "party" && current.phase === "question") delay = 650;
      if (current?.phaseEndsAt) {
        const untilDeadline = current.phaseEndsAt - (Date.now() + offsetRef.current);
        // Past the deadline the room is waiting on a poll to move on: ask again soon.
        delay = untilDeadline > 0 ? Math.min(delay, untilDeadline + 40) : Math.min(delay, 350);
      }
      if (failures > 0) delay = Math.min(8000, 1000 * 2 ** failures);
      timer = setTimeout(poll, delay);
    };

    const poll = async () => {
      const sent = Date.now();
      try {
        const next = await api.state(code, token, controller.signal);
        const received = Date.now();
        offsetRef.current = next.now - (sent + received) / 2;
        setOffset(offsetRef.current);
        failures = 0;
        setOffline(false);
        apply(next);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 404) {
          setMissing(true);
          return;
        }
        failures++;
        if (failures >= 2) setOffline(true);
      }
      if (!controller.signal.aborted) schedule();
    };

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [code, token, credentials, apply]);

  return { credentials, state, offset, missing, offline, apply };
}
