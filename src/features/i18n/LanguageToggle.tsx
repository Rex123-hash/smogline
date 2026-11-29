"use client";

import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./LanguageToggle.module.css";

/** Switches every piece of interface text, and Gemini's answers, between English and Hindi. */
export function LanguageToggle() {
  const { language, t, setLanguage } = useLanguage();
  const next = language === "en" ? "hi" : "en";
  return (
    <button
      type="button"
      className={styles.toggle}
      lang={next}
      aria-label={t("langSwitchLabel")}
      onClick={() => setLanguage(next)}
    >
      {t("langSwitch")}
    </button>
  );
}
