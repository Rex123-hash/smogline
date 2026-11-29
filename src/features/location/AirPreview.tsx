"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/api/client";
import type { AirNowResponse } from "@/lib/api/contracts";
import type { Place } from "@/lib/air/types";
import { categoryKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./AirPreview.module.css";

/** "Right now in Rohini: Very Poor (indicative AQI 342)." for the chosen place. */
export function AirPreview({ place }: { place: Place }) {
  const { t } = useLanguage();
  const [air, setAir] = useState<{ key: string; data: AirNowResponse | null } | null>(null);
  const key = `${place.lat},${place.lon}`;

  useEffect(() => {
    const controller = new AbortController();
    getJson<AirNowResponse>(`/api/air?lat=${place.lat}&lon=${place.lon}`, controller.signal)
      .then((data) => setAir({ key, data }))
      .catch(() => {
        if (!controller.signal.aborted) setAir({ key, data: null });
      });
    return () => controller.abort();
  }, [key, place.lat, place.lon]);

  const current = air?.key === key ? air.data : undefined;
  return (
    <section className={styles.preview} aria-live="polite" aria-busy={current === undefined}>
      {current === undefined ? <p className={styles.skeleton} aria-hidden="true" /> : null}
      {current?.aqi != null ? (
        <p>
          <span className={styles.dot} data-category={current.category} aria-hidden="true" />
          {t("rightNow", { place: place.name, category: t(categoryKey(current.category)), aqi: current.aqi })}
        </p>
      ) : null}
      {current === null || current?.aqi === null ? <p>{t("rightNowUnknown", { place: place.name })}</p> : null}
    </section>
  );
}
