import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { safeGetItem, safeSetItem } from "@/lib/safe-async-storage";

import {
  DICT,
  type AppLocale,
  type DictKey,
} from "./locale-dict";

export type { AppLocale };

const STORAGE_KEY = "@affairage/app_locale";

const LOCALE_ORDER: AppLocale[] = ["fr", "en", "pt", "ar", "es"];

const DATE_LOCALE_MAP: Record<AppLocale, string> = {
  fr: "fr-FR",
  en: "en-US",
  pt: "pt-PT",
  ar: "ar",
  es: "es-ES",
};

type LocaleContextValue = {
  locale: AppLocale;
  /** Locale BCP 47 pour dates (`toLocaleDateString`, etc.). */
  dateLocale: string;
  setLocale: (l: AppLocale) => void;
  toggleLocale: () => void;
  t: (key: DictKey) => string;
  hydrated: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("fr");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await safeGetItem(STORAGE_KEY);
        if (cancelled) return;
        if (
          raw === "en" ||
          raw === "fr" ||
          raw === "pt" ||
          raw === "ar" ||
          raw === "es"
        )
          setLocaleState(raw);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((l: AppLocale) => {
    setLocaleState(l);
    void safeSetItem(STORAGE_KEY, l);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const i = LOCALE_ORDER.indexOf(prev);
      const next = LOCALE_ORDER[(i + 1) % LOCALE_ORDER.length];
      void safeSetItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const dateLocale = DATE_LOCALE_MAP[locale];

  const t = useCallback(
    (key: DictKey) => {
      const row = DICT[key];
      if (!row) return String(key);
      return row[locale];
    },
    [locale]
  );

  const value = useMemo(
    () => ({
      locale,
      dateLocale,
      setLocale,
      toggleLocale,
      t,
      hydrated,
    }),
    [locale, dateLocale, setLocale, toggleLocale, t, hydrated]
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

const fallbackLocale: LocaleContextValue = {
  locale: "fr",
  dateLocale: "fr-FR",
  setLocale: () => {},
  toggleLocale: () => {},
  hydrated: true,
  t: (key: DictKey) => DICT[key]?.fr ?? String(key),
};

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  return ctx ?? fallbackLocale;
}
