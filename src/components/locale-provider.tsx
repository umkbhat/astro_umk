"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { detectLocale, LANG_KEY, LOCALE_META, type Locale } from "@/lib/i18n/locale";
import { t, type UiCopy } from "@/lib/i18n/ui";

type LocaleContextValue = {
  locale: Locale;
  localeReady: boolean;
  setLocale: (locale: Locale) => void;
  tx: (key: keyof UiCopy, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setLocaleState(detectLocale());
      setReady(true);
    }, 0);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    document.documentElement.dir = LOCALE_META[locale].dir;
  }, [locale, ready]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      localeReady: ready,
      setLocale: (next) => {
        localStorage.setItem(LANG_KEY, next);
        setLocaleState(next);
      },
      tx: (key, vars) => t(locale, key, vars),
    }),
    [locale, ready],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useLocale needs LocaleProvider");
  return value;
}
