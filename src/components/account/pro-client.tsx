"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckIcon } from "lucide-react";
import { toast } from "sonner";
import { ProBadge } from "@/components/account/account-client";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { refreshAccount, useAccount } from "@/hooks/use-account";
import { useScene } from "@/hooks/use-scene";
import { api, errorKey } from "@/lib/client/api";
import { FREE_UPLOADS_PER_DAY, formatPrice, PLAN_LIMITS, PRO_PRICE_CENTS } from "@/lib/game/plans";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

const max = (counts: readonly number[]) => counts[counts.length - 1];

export function ProClient() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const me = useAccount();
  const [pending, setPending] = useState(false);
  const welcome = params.get("status") === "welcome";
  useScene({ waterline: "-45vh", depth: 0.2, reef: true });

  // Back from Checkout: the webhook may land a moment after the browser does.
  useEffect(() => {
    if (!welcome) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries++;
      void refreshAccount();
      if (tries >= 6) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [welcome]);

  async function go() {
    setPending(true);
    try {
      const { url } = me?.account?.plan === "pro" ? await api.portal(locale) : await api.checkout(locale);
      window.location.assign(url);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  const rows: { label: MessageKey; free: string; pro: string }[] = [
    { label: "pro.row.uploads", free: String(FREE_UPLOADS_PER_DAY), pro: t("pro.unlimited") },
    { label: "pro.row.starters", free: t("pro.unlimited"), pro: t("pro.unlimited") },
    { label: "pro.row.decks", free: String(PLAN_LIMITS.free.decks), pro: String(PLAN_LIMITS.pro.decks) },
    {
      label: "pro.row.questions",
      free: String(max(PLAN_LIMITS.free.questionCounts)),
      pro: String(max(PLAN_LIMITS.pro.questionCounts)),
    },
    { label: "pro.row.archive", free: "—", pro: "✓" },
    { label: "pro.row.join", free: "✓", pro: "✓" },
  ];

  const account = me?.account;
  const pro = account?.plan === "pro";

  let cta: React.ReactNode;
  if (me === undefined) cta = null;
  else if (!account) {
    cta = (
      <Link href="/login?next=/pro" className={buttonVariants({ variant: "gold", size: "lg", className: "w-full" })}>
        {t("pro.cta.signin")}
      </Link>
    );
  } else if (!me?.billing) {
    cta = (
      <Button variant="outline" size="lg" disabled className="w-full" data-testid="pro-soon">
        {t("pro.cta.soon")}
      </Button>
    );
  } else {
    cta = (
      <Button variant="gold" size="lg" disabled={pending} className="w-full" data-testid="pro-go" onClick={() => void go()}>
        {t(pro ? "pro.cta.manage" : "pro.cta.upgrade")}
      </Button>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-7 px-4 pt-16 pb-16">
      <header className="flex flex-col items-center gap-3 text-center">
        <Sprite id="angler" size={64} className="animate-bob" />
        <h1 className="glitch glitch-sm text-6xl tracking-[0.08em] uppercase max-sm:text-5xl">DeckDive Pro</h1>
        <p className="font-display text-xl leading-snug text-drift">{t("pro.sub")}</p>
      </header>

      {welcome && (
        <p data-testid="pro-welcome" className="panel p-4 text-center font-display text-xl leading-snug text-gold">
          {t(pro ? "pro.welcome" : "pro.welcome.pending")}
        </p>
      )}

      <section className="panel flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <span data-testid="pro-price" className="font-display text-5xl leading-none text-foam">
              {formatPrice(PRO_PRICE_CENTS, locale)}
            </span>
            <span className="font-display text-xl text-drift">{t("pro.month")}</span>
          </p>
          {pro && <ProBadge className="text-base" />}
        </div>
        <table className="w-full font-display text-lg">
          <thead>
            <tr className="text-drift">
              <th className="pb-2 text-left font-normal" />
              <th className="w-24 pb-2 text-center font-normal tracking-[0.14em] uppercase">{t("plan.free")}</th>
              <th className="w-24 pb-2 text-center font-normal tracking-[0.14em] text-gold uppercase">Pro</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line/60">
                <td className="py-2.5 pr-3 leading-snug text-foam">{t(row.label)}</td>
                <td className="py-2.5 text-center text-drift">{row.free}</td>
                <td className="py-2.5 text-center text-gold">{row.pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {cta}
        <ul className="flex flex-col gap-1.5 font-display text-base leading-snug text-drift">
          {(["pro.note.cancel", "pro.note.fair", "pro.note.free"] as const).map((key) => (
            <li key={key} className="flex gap-2">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-lumen" />
              {t(key)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
