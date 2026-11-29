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

const pick = (data: PlanResponse, ids: string[]) => {
  const byId = new Map(data.plan.recommendations.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is Recommendation => r !== undefined);
};

/** The three steps that matter most today, numbered, for the Overview tab. */
export function TopThree({ data }: { data: PlanResponse }) {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="top-title" className={styles.top}>
      <h2 id="top-title">{t("topTitle")}</h2>
      <ol className={styles.topList}>
        {pick(data, data.plan.top).map((r) => (
          <li key={r.id}>{data.narrative.items[r.id]?.title ?? r.title}</li>
        ))}
      </ol>
    </section>
  );
}

/** The "Your day" tab: the brief's named sections, health first, then low-emission routines and indoor air hacks. */
export function PlanSections({ data }: { data: PlanResponse }) {
  const { t } = useLanguage();
  return (
    <>
      {SECTIONS.map(({ key, title, icon }) => {
        const items = pick(data, data.plan.sections[key]);
        return items.length === 0 ? null : (
          <section key={key} aria-labelledby={`section-${key}`} className={styles.section}>
            <h2 id={`section-${key}`} className={`smallcaps ${styles.sectionTitle}`}>
              <Icon name={icon} />
              {t(title)}
            </h2>
            <ol className={styles.list}>
              {items.map((r) => (
                <RecommendationItem key={r.id} item={r} words={data.narrative.items[r.id]} />
              ))}
            </ol>
          </section>
        );
      })}
    </>
  );
}
