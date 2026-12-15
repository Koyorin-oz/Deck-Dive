"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { api } from "@/lib/client/api";
import type { Explanation } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

type View =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; items: Explanation[] }
  | { kind: "error" };

/** Explanations already fetched on this page: one read in the dive shows at once on the revision sheet. */
const known = new Map<string, Explanation[]>();

/** The explanations of your wrong answers to one question, fetched on demand. */
function useWhy(code: string, token: string | null, index: number) {
  const { locale } = useI18n();
  const id = `${code}:${index}:${locale}`;
  const [status, setStatus] = useState<{ id: string; view: View } | null>(null);
  const cached = known.get(id);
  const view: View = cached ? { kind: "ready", items: cached } : status?.id === id ? status.view : { kind: "idle" };
  const busy = view.kind === "loading" || view.kind === "ready";

  const load = useCallback(async () => {
    if (!token || busy) return;
    setStatus({ id, view: { kind: "loading" } });
    try {
      const { items } = await api.explain(code, token, index, locale);
      known.set(id, items);
      setStatus({ id, view: { kind: "ready", items } });
    } catch {
      setStatus({ id, view: { kind: "error" } });
    }
  }, [token, busy, id, code, index, locale]);

  return { view, load };
}

function WhyList({ items }: { items: Explanation[] }) {
  const { t } = useI18n();
  return (
    <ul data-testid="why-list" className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li
          key={i}
          data-testid="why-item"
          data-source={item.source}
          className={cn("flex flex-col gap-1 border-l-2 pl-3", item.mightBeRight ? "border-gold" : "border-ember/70")}
        >
          <span
            className={cn(
              "font-display text-xl leading-tight break-words",
              item.mightBeRight ? "text-gold" : "text-coral line-through decoration-coral/70",
            )}
          >
            “{item.attempt}”
          </span>
          <p className="text-base leading-relaxed break-words text-foam/90">{item.text}</p>
          {item.mightBeRight && (
            <p data-testid="why-maybe" className="font-display text-lg leading-snug text-gold">
              {t("why.maybe")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function WhyBody({ view, retry }: { view: View; retry: () => void }) {
  const { t } = useI18n();
  if (view.kind === "loading" || view.kind === "idle") {
    return (
      <p role="status" className="animate-blink font-display text-lg tracking-[0.16em] text-drift">
        {t("why.loading")}
      </p>
    );
  }
  if (view.kind === "error") {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-3 font-display text-lg text-coral">
        {t("why.error")}
        <button type="button" data-testid="why-retry" className="ghost-button px-2.5 py-1 text-base" onClick={retry}>
          {t("common.retry")}
        </button>
      </p>
    );
  }
  if (view.items.length === 0) return <p className="font-display text-lg text-drift">{t("why.none")}</p>;
  return <WhyList items={view.items} />;
}

const PANEL = "px-corners flex flex-col gap-3 bg-ember/8 px-4 py-3 shadow-[inset_0_0_0_2px_rgb(255_159_67/0.45)]";

/** The revision sheet's "Why was I wrong?": closed at first, it asks the server when opened. */
export function WhyBlock({ code, token, index }: { code: string; token: string | null; index: number }) {
  const { t } = useI18n();
  const panel = useId();
  const [open, setOpen] = useState(false);
  const { view, load } = useWhy(code, token, index);
  // A closed block has nothing to print; an open one prints with the sheet.
  return (
    <section data-testid="why-block" className={cn("flex flex-col gap-2", !open && "no-print")}>
      <button
        type="button"
        data-testid="why-toggle"
        aria-expanded={open}
        aria-controls={panel}
        className="no-print ghost-button self-start px-3 py-1.5 text-lg text-ember hover:text-foam"
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
      >
        <ChevronRightIcon aria-hidden className={cn("size-4 transition-transform", open && "rotate-90")} />
        {t("why.title")}
      </button>
      {open && (
        <div id={panel} data-testid="why-panel" className={PANEL}>
          <WhyBody view={view} retry={() => void load()} />
        </div>
      )}
    </section>
  );
}

/**
 * The small "Why?" of a reveal. What it fetches stays on screen until the
 * next question replaces the reveal, and is kept for the revision sheet.
 */
export function WhyButton({ code, token, index }: { code: string; token: string; index: number }) {
  const { t } = useI18n();
  const panel = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { view, load } = useWhy(code, token, index);

  // On a phone the panel opens below the fold: bring it up once there is something to read.
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open, view.kind]);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        data-testid="why-button"
        aria-expanded={open}
        aria-controls={panel}
        className="ghost-button min-h-9 self-start px-3 py-1 text-lg text-ember hover:text-foam"
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
      >
        <ChevronRightIcon aria-hidden className={cn("size-4 transition-transform", open && "rotate-90")} />
        {t(open ? "why.hide" : "why.button")}
      </button>
      {open && (
        <div ref={box} id={panel} data-testid="why-panel" aria-live="polite" className={cn(PANEL, "scroll-mb-[200px]")}>
          <WhyBody view={view} retry={() => void load()} />
          {view.kind === "ready" && view.items.length > 0 && (
            <p className="font-display text-base leading-snug tracking-[0.06em] text-drift">{t("why.later")}</p>
          )}
        </div>
      )}
    </div>
  );
}
