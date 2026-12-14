"use client";

import Link from "next/link";
import { Sprite } from "@/components/sea/sprite";
import { buttonVariants } from "@/components/ui/button";
import { useDaily } from "@/hooks/use-daily";
import type { Me } from "@/lib/client/api";
import { FREE_DIVES_PER_DAY } from "@/lib/game/plans";
import { useI18n } from "@/lib/i18n/provider";

/** True when this visitor cannot open a dive right now: not signed in, or done for the day. */
export function diveBlocked(me: Me | null | undefined): boolean {
  if (!me?.required) return false;
  if (!me.account) return true;
  return me.quota?.limit != null && me.quota.used >= me.quota.limit;
}

/** What stands between the visitor and a new dive, in place of the buttons. */
export function DiveGate({ me, next }: { me: Me; next: string }) {
  const { t } = useI18n();
  const daily = useDaily();

  if (!me.account) {
    return (
      <div data-testid="gate-signin" className="panel flex flex-col items-center gap-3 p-5 text-center">
        <Sprite id="turtle" size={44} className="animate-bob" />
        <p className="font-display text-2xl leading-none tracking-[0.1em] text-foam uppercase">{t("gate.signin.title")}</p>
        <p className="font-display text-lg leading-snug text-drift">{t("gate.signin.body", { n: FREE_DIVES_PER_DAY })}</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className={buttonVariants({ variant: "default", size: "lg" })}>
          {t("gate.signin.cta")}
        </Link>
      </div>
    );
  }

  return (
    <div data-testid="gate-quota" className="panel flex flex-col items-center gap-3 p-5 text-center">
      <Sprite id="octo" size={44} className="animate-bob" />
      <p className="font-display text-2xl leading-none tracking-[0.1em] text-foam uppercase">
        {t("gate.quota.title", { n: me.quota?.limit ?? FREE_DIVES_PER_DAY })}
      </p>
      <p className="font-display text-lg leading-snug text-drift">
        {t("gate.quota.body", { time: daily?.left ?? "" })}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/pro" className={buttonVariants({ variant: "gold", size: "lg" })}>
          {t("pro.cta.upgrade")}
        </Link>
        <Link href="/daily" className={buttonVariants({ variant: "outline", size: "lg" })}>
          {t("daily.menu")}
        </Link>
      </div>
    </div>
  );
}

/** One line under the buttons: dives left today, or the Pro badge. */
export function QuotaLine({ me }: { me: Me }) {
  const { t } = useI18n();
  if (!me.account || !me.quota) return null;
  if (me.quota.limit === null) {
    return (
      <p data-testid="quota-line" className="text-center font-display text-lg leading-snug text-gold">
        {t("quota.pro")}
      </p>
    );
  }
  return (
    <p data-testid="quota-line" className="text-center font-display text-lg leading-snug text-drift">
      {t("quota.free", { used: me.quota.used, limit: me.quota.limit })}{" "}
      <Link href="/pro" className="text-gold underline-offset-4 hover:underline">
        {t("quota.more")}
      </Link>
    </p>
  );
}
