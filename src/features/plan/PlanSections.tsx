"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import type { PlanResponse } from "@/lib/api/contracts";
import type { Recommendation } from "@/lib/engine/types";
import type { MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { RecommendationItem } from "@/features/plan/RecommendationItem";
import styles from "./Plan.module.css";

const SECTIONS: { key: "health" | "routines" | "indoor"; title: MessageKey; icon: IconName }[] = [
  { key: "health", title: "sectionHealth", icon: "heart" },
  { key: "routines", title: "sectionRoutines", icon: "route" },
  { key: "indoor", title: "sectionIndoor", icon: "home" },
];

/** The top three, then the brief's named sections: Low-emission routines and Indoor air hacks (swaps have their own table). */
export function PlanSections({ data }: { data: PlanResponse }) {
  const { t } = useLanguage();
  const byId = new Map(data.plan.recommendations.map((r) => [r.id, r]));
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((r): r is Recommendation => r !== undefined);
  const list = (items: Recommendation[]) => (
    <ol className={styles.list}>
      {items.map((r) => (
        <RecommendationItem key={r.id} item={r} words={data.narrative.items[r.id]} />
      ))}
    </ol>
  );
  return (
    <>
      <section aria-labelledby="top-title" className={styles.top}>
        <h2 id="top-title">{t("topTitle")}</h2>
        <ol className={styles.topList}>
          {pick(data.plan.top).map((r) => (
            <li key={r.id}>{data.narrative.items[r.id]?.title ?? r.title}</li>
          ))}
        </ol>
      </section>
      {SECTIONS.map(({ key, title, icon }) => {
        const items = pick(data.plan.sections[key]);
        return items.length === 0 ? null : (
          <section key={key} aria-labelledby={`section-${key}`} className={styles.section}>
            <h2 id={`section-${key}`} className={`smallcaps ${styles.sectionTitle}`}>
              <Icon name={icon} />
              {t(title)}
            </h2>
            {list(items)}
          </section>
        );
      })}
    </>
  );
}
