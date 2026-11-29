"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { translator, type Translate } from "@/lib/i18n";
import type { Language } from "@/lib/profile/schema";
import { readStored, writeStored } from "@/features/profile/storage";

interface LanguageState {
  language: Language;
  t: Translate;
  setLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageState | null>(null);
const KEY = "smogline.language";

/** Holds the interface language, remembers it in this browser, and keeps `<html lang>` in sync for screen readers. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const stored = readStored(KEY);
    // Restoring a saved choice after hydration keeps the server and first client render identical.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === "hi" || stored === "en") setLanguageState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    writeStored(KEY, next);
  }, []);

  const value = useMemo(() => ({ language, t: translator(language), setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** The current language and its translator. */
export function useLanguage(): LanguageState {
  const state = useContext(LanguageContext);
  if (!state) throw new Error("useLanguage must be used inside LanguageProvider");
  return state;
}
