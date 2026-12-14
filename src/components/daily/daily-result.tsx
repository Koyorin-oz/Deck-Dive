"use client";

import { useEffect } from "react";
import { Share2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDaily } from "@/hooks/use-daily";
import { dailyLogStore, dailyStreak, recordDaily } from "@/lib/client/daily";
import { useLocalStore } from "@/lib/client/local-store";
import { shareText, tierOfPoints, TIER_POINTS } from "@/lib/game/daily";
import type { MessageKey } from "@/lib/i18n/messages";
import type { PublicDaily } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/** The colours of the share squares, one per rarity tier. */
const TIER_CLASS = [
  "bg-[#4a90e2]",
  "bg-[#3ddc84]",
  "bg-[#ffd166] shadow-[0_0_10px_rgb(255_209_102/0.4)]",
  "bg-[#ff9f43] shadow-[0_0_10px_rgb(255_159_67/0.45)]",
  "bg-lumen shadow-[0_0_14px_rgb(77_227_255/0.7)] rotate-45 scale-75",
];
const MISS_CLASS = "bg-[#1a2740] shadow-[inset_0_0_0_1px_var(--color-line)]";

function markClass(points: number): string {
  const tier = tierOfPoints(points);
  return tier === null ? MISS_CLASS : TIER_CLASS[tier];
}

function markLabel(points: number): MessageKey {
  const tier = tierOfPoints(points);
  return tier === null ? "daily.miss" : (`rarity.${tier}.name` as MessageKey);
}

/** What a finished Daily Dive shows: the round marks, the standing of the day, and the way to share it. */
export function DailyResult({ code, daily, depth }: { code: string; daily: PublicDaily; depth: number }) {
  const { t, n, locale } = useI18n();
  const clock = useDaily();
  const log = useLocalStore(dailyLogStore);
  const { day, rounds } = daily;

  const marks = rounds.join(",");
  useEffect(() => {
    if (marks === "") return;
    const known = dailyLogStore.get()?.[day];
    if (known?.code === code && known.depth === depth && known.rounds?.join(",") === marks) return;
    recordDaily(day, { code, depth, rounds: marks.split(",").map(Number) });
  }, [code, day, depth, marks]);

  const streak = dailyStreak(log, clock?.today ?? day);

  async function share() {
    const text = shareText({ day, depth, rounds, url: `${window.location.origin}/daily`, locale });
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success(t("daily.copied"));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("error.generic"));
    }
  }

  return (
    <section className="flex flex-col gap-4" data-testid="daily-result">
      <h2 className="pane-title">{t("daily.title", { n: day })}</h2>
      <div className="flex flex-wrap items-center gap-2" aria-label={rounds.map((p) => t(markLabel(p))).join(", ")}>
        {rounds.map((points, index) => (
          <span key={index} className={cn("size-9 sm:size-10", markClass(points))} />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 font-display text-base tracking-[0.08em] text-drift">
        {[...TIER_POINTS, 0].map((points) => (
          <span key={points} className="flex items-center gap-1.5">
            <span className={cn("size-3", markClass(points))} />
            {t(markLabel(points))}
          </span>
        ))}
      </p>
      <p className="font-display text-2xl leading-snug text-foam" data-testid="daily-better">
        {daily.better === null ? t("daily.first") : t("daily.better", { p: daily.better })}
      </p>
      <p className="font-display text-lg tracking-[0.08em] text-drift">
        {t("daily.divers", { n: n(daily.divers) })}
        {streak > 0 && <span className="text-gold"> · {t("daily.streak", { n: streak })}</span>}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button size="lg" className="h-14 flex-1 text-xl" onClick={() => void share()} data-testid="daily-share">
          <Share2Icon aria-hidden />
          {t("daily.share")}
        </Button>
        {clock && (
          <p className="font-display text-lg leading-tight tracking-[0.08em] text-drift">
            {t("daily.nextLabel")}
            <span className="block text-3xl text-lumen tabular-nums">{clock.left}</span>
          </p>
        )}
      </div>
    </section>
  );
}
