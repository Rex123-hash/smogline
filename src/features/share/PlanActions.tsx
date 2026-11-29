"use client";

import { useState } from "react";
import type { Place } from "@/lib/air/types";
import type { PlanDayChoice } from "@/lib/engine/types";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { planHref } from "@/features/plan/planHref";
import styles from "./PlanActions.module.css";

interface Props {
  place: Place;
  day: PlanDayChoice;
  onAsk: (trigger: HTMLButtonElement) => void;
}

/**
 * Ask, copy a community link and print. The copied link names only the place and day, so an RWA
 * volunteer can share it with neighbours without sharing anyone's household details.
 */
export function PlanActions({ place, day, onAsk }: Props) {
  const { t } = useLanguage();
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    const url = new URL(planHref(place, day, true), window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  };

  return (
    <div className={`${styles.actions} no-print`}>
      <button type="button" className={styles.primary} onClick={(e) => onAsk(e.currentTarget)}>
        {t("askOpen")}
      </button>
      <button type="button" className={styles.secondary} onClick={() => void copy()}>
        {t("copyLink")}
      </button>
      <button type="button" className={styles.secondary} onClick={() => window.print()}>
        {t("print")}
      </button>
      <p role="status" className={styles.status}>
        {copyStatus === "copied" ? t("copied") : null}
        {copyStatus === "failed" ? t("copyFailed") : null}
      </p>
    </div>
  );
}
