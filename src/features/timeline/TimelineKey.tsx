import { AQI_CATEGORIES } from "@/lib/air/naqi";
import { categoryKey, type Translate } from "@/lib/i18n";
import styles from "./Timeline.module.css";

const LETTERS: Record<(typeof AQI_CATEGORIES)[number], string> = {
  good: "G",
  satisfactory: "S",
  moderate: "M",
  poor: "P",
  very_poor: "V",
  severe: "X",
};

/** The colour key for the bars: swatch, the letter printed under each bar, and the category name. */
export function TimelineKey({ t }: { t: Translate }) {
  return (
    <div className={styles.key6}>
      <p className={styles.keyTitle}>{t("legendTitle")}</p>
      <ul className={styles.keyList}>
        {AQI_CATEGORIES.map((category) => (
          <li key={category}>
            <span className={styles.keySwatch} data-category={category} aria-hidden="true" />
            <span className="mono" aria-hidden="true">
              {LETTERS[category]}
            </span>
            {t(categoryKey(category))}
          </li>
        ))}
      </ul>
      <p className={styles.keyNote}>{t("standardLine")}</p>
    </div>
  );
}
