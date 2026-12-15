"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MailIcon } from "lucide-react";
import { toast } from "sonner";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { refreshAccount, useAccount } from "@/hooks/use-account";
import { useScene } from "@/hooks/use-scene";
import { api, errorKey } from "@/lib/client/api";
import { FREE_UPLOADS_PER_DAY } from "@/lib/game/plans";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";

/** A path on this site, or home: never somewhere a crafted link chose. */
export function safeNext(next: string | null): string {
  return next && /^\/(?![/\\])[^\s]*$/.test(next) && next.length <= 200 ? next : "/";
}

/** Google's "G", drawn here: lucide ships no brand marks. */
function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 18 18" className="size-5">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

/** Microsoft's four squares. */
function MicrosoftMark() {
  return (
    <svg aria-hidden viewBox="0 0 21 21" className="size-5">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

const OAUTH_BUTTON = buttonVariants({
  variant: "secondary",
  size: "lg",
  className: "w-full !normal-case max-sm:px-3 max-sm:text-xl max-sm:tracking-[0.04em]",
});

const OAUTH_ERRORS: Record<string, MessageKey> = {
  google: "login.error.google",
  microsoft: "login.error.microsoft",
  microsoft_email: "login.error.microsoft_email",
  microsoft_unverified: "login.error.microsoft_unverified",
};

export function LoginClient() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const me = useAccount();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<{ to: string; devLink: string | null } | null>(null);
  useScene({ waterline: "-45vh", depth: 0.12, reef: true });

  useEffect(() => {
    const key = OAUTH_ERRORS[params.get("error") ?? ""];
    if (key) toast.error(t(key), { duration: key === "login.error.microsoft_email" || key === "login.error.microsoft_unverified" ? 12_000 : undefined });
  }, [params, t]);

  useEffect(() => {
    if (me?.account) router.replace(next === "/" ? "/account" : next);
  }, [me, next, router]);

  async function send() {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      toast.error(t("login.error.email"));
      document.getElementById("login-email")?.focus();
      return;
    }
    setPending(true);
    try {
      const result = await api.loginEmail({ email: address, lang: locale, next });
      setSent({ to: address, devLink: result.devLink });
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(false);
    }
  }

  if (me === undefined || me?.account) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Sprite id="turtle" size={72} className="animate-bob" />
        <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{t("common.loading")}</p>
      </div>
    );
  }

  const methods = me?.methods ?? { email: false, google: false, microsoft: false };
  const oauth = methods.google || methods.microsoft;
  const none = !methods.email && !oauth;

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-7 px-4 pt-16 pb-16">
      <header className="flex flex-col items-center gap-3 text-center">
        <Sprite id="turtle" size={56} className="animate-bob" />
        <h1 data-testid="login-title" className="glitch glitch-sm text-5xl tracking-[0.08em] uppercase">
          {t("login.title")}
        </h1>
        <p className="font-display text-lg leading-snug text-drift">{t("login.sub", { n: FREE_UPLOADS_PER_DAY })}</p>
      </header>

      {sent ? (
        <section data-testid="login-sent" className="panel flex flex-col items-center gap-4 p-6 text-center">
          <MailIcon className="size-9 text-lumen" />
          <p className="font-display text-2xl leading-none tracking-[0.1em] text-foam uppercase">{t("login.sent.title")}</p>
          <p className="font-display text-lg leading-snug text-drift">
            {t("login.sent.body", { email: sent.to })}
          </p>
          {sent.devLink && (
            <a href={sent.devLink} data-testid="login-dev-link" className={buttonVariants({ variant: "gold" })}>
              {t("login.sent.dev")}
            </a>
          )}
          <button
            type="button"
            className="font-display text-lg text-lumen underline-offset-4 hover:underline"
            onClick={() => setSent(null)}
          >
            {t("login.sent.again")}
          </button>
        </section>
      ) : (
        <section className="panel flex flex-col gap-5 p-6">
          {none && <p className="font-display text-lg leading-snug text-drift">{t("login.none")}</p>}
          {oauth && (
            <div className="flex flex-col gap-3">
              {methods.google && (
                <a
                  href={`/api/auth/google?next=${encodeURIComponent(next)}`}
                  data-testid="login-google"
                  className={OAUTH_BUTTON}
                >
                  <GoogleMark />
                  {t("login.google")}
                </a>
              )}
              {methods.microsoft && (
                <a
                  href={`/api/auth/microsoft?next=${encodeURIComponent(next)}`}
                  data-testid="login-microsoft"
                  className={OAUTH_BUTTON}
                >
                  <MicrosoftMark />
                  {t("login.microsoft")}
                </a>
              )}
            </div>
          )}
          {oauth && methods.email && (
            <div className="flex items-center gap-3 font-display text-lg text-drift uppercase">
              <span className="h-px flex-1 bg-line" />
              {t("login.or")}
              <span className="h-px flex-1 bg-line" />
            </div>
          )}
          {methods.email && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <Label htmlFor="login-email">{t("login.email")}</Label>
              <Input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t("login.email.placeholder")}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={pending}
                maxLength={254}
              />
              <Button type="submit" variant="gold" size="lg" disabled={pending} data-testid="login-send">
                <MailIcon className="size-5" />
                {t(pending ? "login.sending" : "login.send")}
              </Button>
              <p className="font-display text-base leading-snug text-drift">{t("login.nopassword")}</p>
            </form>
          )}
        </section>
      )}

      <p className="text-center font-display text-base leading-snug text-drift">
        {t("login.legal.before")}{" "}
        <Link href="/terms" className="text-lumen underline-offset-4 hover:underline">
          {t("legal.terms")}
        </Link>{" "}
        {t("login.legal.and")}{" "}
        <Link href="/privacy" className="text-lumen underline-offset-4 hover:underline">
          {t("legal.privacy")}
        </Link>
        .
      </p>
    </div>
  );
}

// A link works once: an effect that runs twice must share the first request, not send a second.
const spending = new Map<string, Promise<unknown>>();

function spend(token: string): Promise<unknown> {
  let request = spending.get(token);
  if (!request) {
    request = api.verify(token);
    spending.set(token, request);
  }
  return request;
}

/** The page a sign-in link opens: it spends the link with a POST, then goes on. */
export function VerifyClient() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const next = safeNext(params.get("next"));
  const [failed, setFailed] = useState<MessageKey | null>(token ? null : "login.verify.expired");
  useScene({ waterline: "-45vh", depth: 0.12, reef: true });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    spend(token)
      .then(async () => {
        await refreshAccount();
        if (!cancelled) router.replace(next);
      })
      .catch((error: unknown) => {
        const key = errorKey(error);
        if (!cancelled) setFailed(key === "error.link_expired" ? "login.verify.expired" : key);
      });
    return () => {
      cancelled = true;
    };
  }, [token, next, router]);

  if (failed) {
    return (
      <div className="mx-auto flex w-full max-w-[460px] flex-col items-center gap-5 px-4 py-24 text-center">
        <Sprite id="crab" size={64} className="animate-bob" />
        <p data-testid="verify-failed" className="font-display text-2xl leading-snug text-foam">
          {t(failed)}
        </p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className={buttonVariants({ variant: "default" })}>
          {t("login.verify.retry")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
      <Sprite id="turtle" size={72} className="animate-bob" />
      <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{t("login.verify.pending")}</p>
    </div>
  );
}
