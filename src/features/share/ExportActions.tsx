"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { PlanResponse } from "@/lib/api/contracts";
import { reportFileName, reportHtml } from "@/lib/report";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { planHref } from "@/features/plan/planHref";
import styles from "./ExportActions.module.css";

/**
 * Export report (the whole plan as one printable HTML file) and Copy community link (place and
 * day only, so an RWA volunteer can share it without anyone's household details).
 */
export function ExportActions({ data }: { data: PlanResponse }) {
  const { t, language } = useLanguage();
  const [status, setStatus] = useState<"idle" | "exported" | "copied" | "copyFailed">("idle");

  const exportReport = () => {
    const html = reportHtml(data, t, language, new Date().toLocaleString(language === "hi" ? "hi-IN" : "en-IN"));
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = reportFileName(data.place.name, data.plan.date);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    setStatus("exported");
  };

  const copy = async () => {
    const url = new URL(planHref(data.place, data.plan.day, true), window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("copyFailed");
    }
  };

  const messages = { idle: null, exported: t("exported"), copied: t("copied"), copyFailed: t("copyFailed") } as const;
  return (
    <>
      <button type="button" className={styles.primary} onClick={exportReport}>
        <Icon name="printer" size={18} />
        {t("exportReport")}
      </button>
      <button type="button" className={styles.secondary} onClick={() => void copy()}>
        <Icon name="link" size={18} />
        {t("copyLink")}
      </button>
      <p role="status" className={styles.status}>
        {messages[status]}
      </p>
    </>
  );
}
