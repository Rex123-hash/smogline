"use client";

import type { PlanTotals } from "@/lib/engine/types";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./Plan.module.css";

/** The sticky sidebar: the day's estimated dose cut, CO2 saved and who the plan protects. */
export function DayNumbers({ totals }: { totals: PlanTotals }) {
  const { t } = useLanguage();
  return (
    <aside className={styles.numbers} aria-labelledby="numbers-title">
      <h2 id="numbers-title" className="smallcaps">
        {t("dayNumbers")}
      </h2>
      <dl>
        <div>
          <dt className={styles.big}>
            <span className="mono">{totals.doseReductionPct}%</span>
          </dt>
          <dd>
            {t("doseCut")} ({t("estimate")})
          </dd>
        </div>
        {totals.co2SavedKgPerWeek > 0 ? (
          <div>
            <dt className={styles.big}>
              <span className="mono">{totals.co2SavedKgPerWeek}</span>
            </dt>
            <dd>{t("co2Saved")}</dd>
          </div>
        ) : null}
        <div>
          <dt className="smallcaps">{t("protects")}</dt>
          <dd>{totals.protects}</dd>
        </div>
      </dl>
    </aside>
  );
}
