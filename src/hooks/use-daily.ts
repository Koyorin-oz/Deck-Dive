"use client";

import { useEffect, useState } from "react";
import { dailyNumber, nextDailyAt } from "@/lib/game/daily";

function hms(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/**
 * Today's Daily Dive and the time left before the next one, by this device's
 * clock. Null until mounted, so the server render and hydration agree.
 */
export function useDaily(): { today: number; left: string } | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return null;
  return { today: dailyNumber(now), left: hms(nextDailyAt(now) - now) };
}
