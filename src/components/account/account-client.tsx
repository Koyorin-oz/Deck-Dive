"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboardIcon, LogOutIcon } from "lucide-react";
import { toast } from "sonner";
import { uploadsLeftText } from "@/components/account/dive-gate";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { refreshAccount, useAccount } from "@/hooks/use-account";
import { useScene } from "@/hooks/use-scene";
import { api, errorKey } from "@/lib/client/api";
import { useI18n } from "@/lib/i18n/provider";

export function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={`bg-gold px-1.5 font-display text-sm leading-[18px] tracking-[0.18em] text-shallow uppercase ${className ?? ""}`}
    >
      Pro
    </span>
  );
}

/** The signed-in account: plan, today's uploads, billing and signing out. */
export function AccountClient() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const me = useAccount();
  const [pending, setPending] = useState(false);
  useScene({ waterline: "-45vh", depth: 0.12, reef: true });

  useEffect(() => {
    if (me && !me.account) router.replace("/login?next=/account");
  }, [me, router]);

  async function signOut() {
    setPending(true);
    try {
      await api.logout();
      await refreshAccount();
      router.push("/");
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  async function billing() {
    setPending(true);
    try {
      window.location.assign((await api.portal(locale)).url);
    } catch (error) {
      toast.error(t(errorKey(error)));
      setPending(false);
    }
  }

  const account = me?.account;
  if (!account) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="turtle" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{t("common.loading")}</p>
      </div>
    );
  }
  const pro = account.plan === "pro";
  const date = (ms: number) => new Date(ms).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", { dateStyle: "long" });

  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-7 px-4 pt-16 pb-16">
      <header className="flex flex-col items-center gap-3 text-center">
        <Sprite id={pro ? "angler" : "turtle"} size={56} className="animate-bob" />
        <h1 className="glitch glitch-sm text-5xl tracking-[0.08em] uppercase">{t("account.title")}</h1>
        <p data-testid="account-email" className="font-display text-xl break-all text-foam">
          {account.email}
        </p>
      </header>

      <section className="panel flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="pane-title">{t("account.plan")}</h2>
          {pro ? (
            <ProBadge />
          ) : (
            <span className="font-display text-lg tracking-[0.14em] text-drift uppercase">{t("plan.free")}</span>
          )}
        </div>
        {me.quota && (
          <p data-testid="account-quota" className="font-display text-lg leading-snug text-drift">
            {me.quota.left === null ? t("quota.pro") : uploadsLeftText(t, me.quota.left)}
          </p>
        )}
        {pro && account.proUntil && (
          <p className="font-display text-lg leading-snug text-drift">{t("account.renews", { date: date(account.proUntil) })}</p>
        )}
        <div className="flex flex-wrap gap-3">
          {!pro && (
            <Link href="/pro" className={buttonVariants({ variant: "gold" })}>
              {t("pro.cta.upgrade")}
            </Link>
          )}
          {account.billing && me.billing && (
            <Button variant="outline" disabled={pending} onClick={() => void billing()}>
              {t("pro.cta.manage")}
            </Button>
          )}
        </div>
      </section>

      {me.admin && (
        <Link href="/admin" className={buttonVariants({ variant: "outline" })} data-testid="account-admin">
          <LayoutDashboardIcon className="size-4" />
          {t("account.admin")}
        </Link>
      )}

      <Button variant="outline" disabled={pending} onClick={() => void signOut()} data-testid="account-logout">
        <LogOutIcon className="size-4" />
        {t("account.logout")}
      </Button>
    </div>
  );
}
