"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n";
import styles from "./StartAside.module.css";

/** A typical Delhi November day (PM2.5 by hour), drawn small as a preview of the plan's timeline. */
const SAMPLE = [
  320, 330, 340, 345, 350, 355, 350, 330, 300, 262, 221, 190, 171, 160, 166, 182, 212, 251, 289, 309, 318, 324, 329,
  330,
];
const TONE = (pm: number) => (pm > 250 ? "severe" : pm > 120 ? "very_poor" : pm > 90 ? "poor" : "moderate");

const PROMISES: { icon: IconName; text: MessageKey }[] = [
  { icon: "clock", text: "getHours" },
  { icon: "heart", text: "getFamily" },
  { icon: "leaf", text: "getSwaps" },
];

/** The start screen's right column: what the plan will contain, with a small drawn preview, so the page never looks empty. */
export function StartAside() {
  const { t } = useLanguage();
  return (
    <section className={styles.aside} aria-labelledby="get-title">
      <h2 id="get-title" className="smallcaps">
        {t("getTitle")}
      </h2>
      <figure className={styles.sample}>
        <svg
          viewBox="0 0 240 64"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
          className={styles.svg}
        >
          {SAMPLE.map((pm, h) => (
            <rect
              key={h}
              x={h * 10 + 1}
              y={64 - (pm / 360) * 60}
              width="8"
              height={(pm / 360) * 60}
              data-tone={TONE(pm)}
            />
          ))}
          <path d="M131 3v-2h18v2" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
        </svg>
        <figcaption>{t("sampleCaption")}</figcaption>
      </figure>
      <ul className={styles.list}>
        {PROMISES.map(({ icon, text }) => (
          <li key={text}>
            <Icon name={icon} />
            <span>{t(text)}</span>
          </li>
        ))}
      </ul>
      <p className={styles.privacy}>{t("privacyNote")}</p>
    </section>
  );
}
