"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { format, MESSAGES, type Locale, type MessageKey } from "./messages";

interface I18n {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** Formats a number the way the locale writes it: 10 935 or 10,935. */
  n: (value: number) => string;
}

const I18nContext = createContext<I18n | null>(null);

export const LOCALE_COOKIE = "dd_locale";

export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    setLocaleState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18n>(() => {
    const numbers = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB");
    return {
      locale,
      setLocale,
      t: (key, vars) => format(MESSAGES[locale][key], vars),
      n: (v) => numbers.format(v),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
