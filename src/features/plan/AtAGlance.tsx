"use client";

import { Icon } from "@/components/ui/Icon";
import { categoryOf } from "@/lib/air/naqi";
import type { EnginePlan } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";
import { categoryKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./AtAGlance.module.css";

/** Three ruled figures under the headline: the AQI right now, and the day's cleanest and worst windows. */
export function AtAGlance({ plan }: { plan: EnginePlan }) {
  const { t } = useLanguage();
  const { cleanest, worst } = plan.windows;
  const category = plan.aqiNow === null ? null : categoryOf(plan.aqiNow);
  return (
    <dl className={styles.strip}>
      <div className={styles.cell}>
        <dt>
          <Icon name="wind" size={16} />
          {t("glanceNow")}
        </dt>
        <dd className={styles.figure}>{plan.aqiNow ?? "–"}</dd>
        <dd className={styles.detail}>
          <span className={styles.swatch} data-category={category ?? "unknown"} aria-hidden="true" />
          {t(categoryKey(category))} · {t("cpcbHourly")}
        </dd>
      </div>
      <div className={styles.cell}>
        <dt>
          <Icon name="clock" size={16} />
          {t("glanceCleanest")}
        </dt>
        <dd className={styles.figure}>{cleanest ? rangeLabel(cleanest.start, cleanest.end) : "–"}</dd>
        <dd className={styles.detail}>{cleanest ? `PM2.5 ${cleanest.meanPm25} µg/m³` : t("noWindow")}</dd>
      </div>
      <div className={styles.cell}>
        <dt>
          <Icon name="clock" size={16} />
          {t("glanceWorst")}
        </dt>
        <dd className={styles.figure}>{worst ? rangeLabel(worst.start, worst.end) : "–"}</dd>
        <dd className={styles.detail}>{worst ? `PM2.5 ${worst.meanPm25} µg/m³` : "–"}</dd>
      </div>
    </dl>
  );
}
