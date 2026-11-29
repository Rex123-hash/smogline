"use client";

import type { PlanResponse } from "@/lib/api/contracts";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./Plan.module.css";

/** Sustainable swaps as a ruled table: Instead of / Try / What changes. */
export function SwapsTable({ data }: { data: PlanResponse }) {
  const { t } = useLanguage();
  const swaps = data.plan.sections.swaps
    .map((id) => data.plan.recommendations.find((r) => r.id === id))
    .filter((r) => r?.swap !== undefined);
  if (swaps.length === 0) return null;
  return (
    <section aria-labelledby="swaps-title" className={styles.section}>
      <h2 id="swaps-title">{t("sectionSwaps")}</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t("insteadOf")}</th>
              <th scope="col">{t("tryThis")}</th>
              <th scope="col">{t("whatChanges")}</th>
            </tr>
          </thead>
          <tbody>
            {swaps.map((r) =>
              r?.swap ? (
                <tr key={r.id}>
                  <th scope="row">{r.swap.from}</th>
                  <td>
                    <strong>{data.narrative.items[r.id]?.title ?? r.title}</strong>
                    <br />
                    <span className="muted">{data.narrative.items[r.id]?.why ?? r.detail}</span>
                  </td>
                  <td>
                    {r.impact.note}
                    <details className={styles.details}>
                      <summary>{t("howCalculated")}</summary>
                      <p>{r.impact.method}</p>
                    </details>
                  </td>
                </tr>
              ) : null,
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
