"use client";

import Link from "next/link";
import type { Narrative } from "@/lib/api/contracts";
import type { Recommendation } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./Plan.module.css";

interface Props {
  item: Recommendation;
  words: Narrative["items"][string] | undefined;
}

/**
 * One plan step: time, title, Gemini's "why" for this household, the impact line with a bar for
 * the dose cut, and a native disclosure showing exactly how the number was calculated.
 */
export function RecommendationItem({ item, words }: Props) {
  const { t } = useLanguage();
  const pct = item.impact.doseReductionPct;
  return (
    <li className={styles.item}>
      <p className={`mono ${styles.time}`}>
        {item.slot === "anytime" ? t("anytime") : rangeLabel(item.slot.start, item.slot.end)}
      </p>
      <div>
        <h3 className={styles.itemTitle}>{words?.title ?? item.title}</h3>
        <p className="muted">{words?.why ?? item.detail}</p>
        <div className={styles.impact}>
          {pct !== undefined ? (
            <p className={styles.impactFigure}>
              <span className="mono">−{pct}%</span>
              <span className={styles.impactUnit}>{t("lessDose")}</span>
              <span className={styles.meter} aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </span>
              <span className={styles.estimate}>({t("estimate")})</span>
            </p>
          ) : (
            <p className={styles.impactNote}>
              {item.impact.note} <span className={styles.estimate}>({t("estimate")})</span>
            </p>
          )}
        </div>
        <details className={styles.details}>
          <summary>{t("howCalculated")}</summary>
          <p>{item.impact.method}</p>
          <Link href="/about#impact">{t("methodLink")}</Link>
        </details>
      </div>
    </li>
  );
}
