"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./PlanTabs.module.css";

export const PLAN_TABS = ["overview", "day", "swaps", "ask"] as const;
export type PlanTab = (typeof PLAN_TABS)[number];

const LABELS: Record<PlanTab, { label: MessageKey; icon: IconName }> = {
  overview: { label: "tabOverview", icon: "wind" },
  day: { label: "tabDay", icon: "route" },
  swaps: { label: "tabSwaps", icon: "leaf" },
  ask: { label: "tabAsk", icon: "message" },
};

/** The tab whose id is in the URL hash, so a tab can be linked and survives a reload. */
export function tabFromHash(hash: string): PlanTab {
  const id = hash.replace(/^#/, "");
  return (PLAN_TABS as readonly string[]).includes(id) ? (id as PlanTab) : "overview";
}

interface Props {
  active: PlanTab;
  onChange: (tab: PlanTab) => void;
  actions: ReactNode;
}

/**
 * The plan's top bar: a WAI-ARIA tab list (arrow keys, Home and End move between tabs; the panel
 * follows) and the export and share actions on the right. It sticks to the top while scrolling.
 */
export function PlanTabs({ active, onChange, actions }: Props) {
  const { t } = useLanguage();
  const refs = useRef<Partial<Record<PlanTab, HTMLButtonElement | null>>>({});
  const onKeyDown = (e: KeyboardEvent) => {
    const index = PLAN_TABS.indexOf(active);
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: PLAN_TABS.length - 1,
    };
    const target = moves[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const next = PLAN_TABS[(target + PLAN_TABS.length) % PLAN_TABS.length] ?? "overview";
    onChange(next);
    refs.current[next]?.focus();
  };
  return (
    <div className={`${styles.bar} no-print`}>
      <div role="tablist" aria-label={t("planSections")} className={styles.tabs} onKeyDown={onKeyDown}>
        {PLAN_TABS.map((tab) => (
          <button
            key={tab}
            ref={(el) => {
              refs.current[tab] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${tab}`}
            aria-selected={tab === active}
            aria-controls={`panel-${tab}`}
            tabIndex={tab === active ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(tab)}
          >
            <Icon name={LABELS[tab].icon} size={18} />
            {t(LABELS[tab].label)}
          </button>
        ))}
      </div>
      <div className={styles.actions}>{actions}</div>
    </div>
  );
}
