"use client";

import Link from "next/link";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { LanguageToggle } from "@/features/i18n/LanguageToggle";
import styles from "./SiteChrome.module.css";

/** Skip link and the top bar: wordmark with its one-line purpose, "How it works" and the Hindi/English switch. No hero. */
export function SiteHeader() {
  const { t } = useLanguage();
  return (
    <>
      <a href="#main" className="skip-link">
        {t("skip")}
      </a>
      <header className={`${styles.header} no-print`}>
        <Link href="/" className={styles.brand}>
          <span className={styles.wordmark}>Smogline</span>
          <span className={styles.tagline}>{t("tagline")}</span>
        </Link>
        <nav aria-label="Site" className={styles.nav}>
          <Link href="/about">{t("howItWorks")}</Link>
          <LanguageToggle />
        </nav>
      </header>
    </>
  );
}

/** Footer with the standing caveat (estimates, not medical advice; model forecast, not ground stations) and privacy. */
export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className={styles.footer}>
      <p>{t("footer")}</p>
      <p>
        {t("privacyNote")} <Link href="/about">{t("footerAbout")}</Link>
      </p>
    </footer>
  );
}
