"use client";

import Link from "next/link";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDaily } from "@/hooks/use-daily";
import type { Me } from "@/lib/client/api";
import { FREE_UPLOADS_PER_DAY } from "@/lib/game/plans";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

type Source = "decks" | "starters";
type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** "4 PowerPoints left today", with the singular and the empty day spelled out. */
export function uploadsLeftText(t: Translate, left: number): string {
  if (left <= 0) return t("quota.free.none");
  if (left === 1) return t("quota.free.one");
  return t("quota.free", { n: left });
}

/** The toast for a dive that has more PowerPoints than the day has left. */
export function quotaShortText(t: Translate, left: number): string {
  if (left <= 0) return t("error.quota_reached");
  return left === 1 ? t("error.quota_short.one") : t("error.quota_short", { left });
}

/**
 * True when this visitor cannot open a dive from this source right now: not
 * signed in, or out of uploads for the day. Starter packs never run out.
 */
export function diveBlocked(me: Me | null | undefined, source: Source): boolean {
  if (!me?.required) return false;
  if (!me.account) return true;
  return source === "decks" && me.quota?.left === 0;
}

/** What stands between the visitor and a new dive, in place of the buttons. */
export function DiveGate({ me, next, onStarters }: { me: Me; next: string; onStarters?: () => void }) {
  const { t } = useI18n();
  const daily = useDaily();

  if (!me.account) {
    return (
      <div data-testid="gate-signin" className="panel flex flex-col items-center gap-3 p-5 text-center">
        <Sprite id="turtle" size={44} className="animate-bob" />
        <p className="font-display text-2xl leading-none tracking-[0.1em] text-foam uppercase">{t("gate.signin.title")}</p>
        <p className="font-display text-lg leading-snug text-drift">{t("gate.signin.body", { n: FREE_UPLOADS_PER_DAY })}</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className={buttonVariants({ variant: "default", size: "lg" })}>
          {t("gate.signin.cta")}
        </Link>
      </div>
    );
  }

  return (
    <div data-testid="gate-quota" className="panel flex flex-col items-center gap-3 p-5 text-center">
      <Sprite id="octo" size={44} className="animate-bob" />
      <p className="font-display text-2xl leading-none tracking-[0.1em] text-foam uppercase">{t("gate.quota.title")}</p>
      <p className="font-display text-lg leading-snug text-drift">
        {t("gate.quota.body", { n: me.quota?.limit ?? FREE_UPLOADS_PER_DAY, time: daily?.left ?? "" })}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/pro" className={buttonVariants({ variant: "gold", size: "lg" })}>
          {t("pro.cta.upgrade")}
        </Link>
        {onStarters && (
          <Button type="button" variant="outline" size="lg" data-testid="gate-starters" onClick={onStarters}>
            {t("gate.quota.starters")}
          </Button>
        )}
        <Link href="/daily" className={buttonVariants({ variant: "outline", size: "lg" })}>
          {t("daily.menu")}
        </Link>
      </div>
    </div>
  );
}

/**
 * One line under the buttons: PowerPoints left today, a warning when the decks
 * picked are more than that, or the Pro badge.
 */
export function QuotaLine({ me, source, selected }: { me: Me; source: Source; selected: number }) {
  const { t } = useI18n();
  if (!me.account || !me.quota) return null;
  if (me.quota.left === null) {
    return (
      <p data-testid="quota-line" className="text-center font-display text-lg leading-snug text-gold">
        {t("quota.pro")}
      </p>
    );
  }
  const left = me.quota.left;
  const over = source === "decks" && selected > left;
  let text: string;
  if (over) text = t(left === 1 ? "quota.over.one" : "quota.over", { selected, left });
  else if (source === "starters") text = `${uploadsLeftText(t, left)} ${t("quota.starters")}`;
  else text = uploadsLeftText(t, left);
  return (
    <p
      data-testid="quota-line"
      data-over={over || undefined}
      className={cn("text-center font-display text-lg leading-snug", over ? "text-coral" : "text-drift")}
    >
      {text}{" "}
      <Link href="/pro" className="text-gold underline-offset-4 hover:underline">
        {t("quota.more")}
      </Link>
    </p>
  );
}
