"use client";

import Link from "next/link";
import type { PlanResponse } from "@/lib/api/contracts";
import { categoryOf } from "@/lib/air/naqi";
import { categoryKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { planHref } from "@/features/plan/planHref";
import styles from "./Plan.module.css";

/** "Sat 28 Nov" from an ISO date, in the reader's language, without depending on the server's time zone. */
function dateLabel(iso: string, language: string): string {
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

/** Place, date, Gemini's headline and summary, the AQI now, and the Today/Tomorrow switch. */
export function Masthead({ data, community }: { data: PlanResponse; community: boolean }) {
  const { t, language } = useLanguage();
  const { plan, place, narrative, source } = data;
  const placeRef = { name: place.name, lat: place.lat, lon: place.lon };
  return (
    <header className={styles.masthead}>
      <p className="smallcaps">
        {place.name} · <time dateTime={plan.date}>{dateLabel(plan.date, language)}</time>
      </p>
      <h1 className={styles.headline}>{narrative.headline}</h1>
      <p className={styles.summary}>{narrative.summary}</p>
      {plan.aqiNow !== null ? (
        <p className={styles.aqiNow}>
          {t("aqiNow")}: <strong className="mono">{plan.aqiNow}</strong> · {t(categoryKey(categoryOf(plan.aqiNow)))}
        </p>
      ) : null}
      {source === "fallback" ? <p className={styles.note}>{t("fallbackNote")}</p> : null}
      <nav aria-label={t("planFor")} className={`${styles.dayNav} no-print`}>
        {(["today", "tomorrow"] as const).map((d) => (
          <Link
            key={d}
            href={planHref(placeRef, d, community)}
            aria-current={plan.day === d ? "page" : undefined}
            className={styles.dayLink}
          >
            {t(d)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
