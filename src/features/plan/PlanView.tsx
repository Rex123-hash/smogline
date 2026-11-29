"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { DayNumbers } from "@/features/plan/DayNumbers";
import { Masthead } from "@/features/plan/Masthead";
import { PlanSections } from "@/features/plan/PlanSections";
import { PlanSkeleton } from "@/features/plan/PlanSkeleton";
import { SwapsTable } from "@/features/plan/SwapsTable";
import { usePlan, type PlanParams } from "@/features/plan/usePlan";
import { PlanActions } from "@/features/share/PlanActions";
import { Timeline } from "@/features/timeline/Timeline";
import styles from "./Plan.module.css";

// The Ask drawer is only downloaded when someone opens it.
const AskDrawer = dynamic(() => import("@/features/ask/AskDrawer").then((m) => m.AskDrawer), { ssr: false });

/** The plan screen: masthead, timeline, the day's steps, swaps, numbers and actions. */
export function PlanView(params: PlanParams) {
  const { t, language } = useLanguage();
  const { state, retry } = usePlan(params, language);
  const [askTrigger, setAskTrigger] = useState<HTMLButtonElement | null>(null);
  const closeAsk = useCallback(() => {
    askTrigger?.focus();
    setAskTrigger(null);
  }, [askTrigger]);

  if (state.status === "loading") return <PlanSkeleton label={t("loading")} />;
  if (state.status === "error") {
    return (
      <div role="alert" className={styles.error}>
        <p>{t("planError")}</p>
        <button type="button" onClick={retry} className={styles.retry}>
          {t("retry")}
        </button>
      </div>
    );
  }
  const { data, profile, community } = state;
  const place = { name: data.place.name, lat: data.place.lat, lon: data.place.lon };
  return (
    <div>
      <p role="status" className="visually-hidden">
        {data.narrative.headline}
      </p>
      <Masthead data={data} community={community} />
      {community ? (
        <p className={styles.notice}>
          {t("communityNote")} <Link href="/">{t("myPlan")}</Link>
        </p>
      ) : null}
      {data.plan.severe ? (
        <p className={styles.severe}>
          {t("severeTitle")}: {data.narrative.items["health.severe_protocol"]?.why ?? ""}
        </p>
      ) : null}
      {data.plan.stubbleSeason ? <p className="muted">{t("stubble")}</p> : null}
      {data.plan.windows.cleanest === null ? <p className={styles.notice}>{t("noWindow")}</p> : null}
      <Timeline hours={data.plan.hours} windows={data.plan.windows} />
      <div className={styles.layout}>
        <div className={styles.mainCol}>
          <PlanSections data={data} />
          <SwapsTable data={data} />
        </div>
        <div className={styles.side}>
          <DayNumbers totals={data.plan.totals} />
          <PlanActions place={place} day={data.plan.day} onAsk={setAskTrigger} />
        </div>
      </div>
      {askTrigger ? (
        <AskDrawer
          onClose={closeAsk}
          context={{ lat: place.lat, lon: place.lon, placeName: place.name, day: data.plan.day, profile }}
        />
      ) : null}
    </div>
  );
}
