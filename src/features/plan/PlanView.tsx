"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { DayNumbers } from "@/features/plan/DayNumbers";
import { Masthead } from "@/features/plan/Masthead";
import { PlanSections, TopThree } from "@/features/plan/PlanSections";
import { PlanSkeleton } from "@/features/plan/PlanSkeleton";
import { PlanTabs, tabFromHash, type PlanTab } from "@/features/plan/PlanTabs";
import { SwapsTable } from "@/features/plan/SwapsTable";
import { usePlan, type PlanParams } from "@/features/plan/usePlan";
import { ExportActions } from "@/features/share/ExportActions";
import { Timeline } from "@/features/timeline/Timeline";
import styles from "./Plan.module.css";

// The Ask panel is only downloaded the first time its tab is opened.
const AskPanel = dynamic(() => import("@/features/ask/AskPanel").then((m) => m.AskPanel), { ssr: false });

function Panel({ tab, active, children }: { tab: PlanTab; active: PlanTab; children: ReactNode }) {
  return (
    <div
      role="tabpanel"
      id={`panel-${tab}`}
      aria-labelledby={`tab-${tab}`}
      hidden={tab !== active}
      tabIndex={0}
      className={styles.panel}
    >
      {children}
    </div>
  );
}

/** The plan screen: masthead, then a tab bar (Overview, Your day, Swaps, Ask) with Export report and share. */
export function PlanView(params: PlanParams) {
  const { t, language } = useLanguage();
  const { state, retry } = usePlan(params, language);
  const [tab, setTab] = useState<PlanTab>("overview");
  const [askOpened, setAskOpened] = useState(false);

  useEffect(() => {
    // The tab in the URL hash is restored after hydration, so server and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(tabFromHash(window.location.hash));
  }, []);

  const choose = (next: PlanTab) => {
    setTab(next);
    if (next === "ask") setAskOpened(true);
    window.history.replaceState(
      null,
      "",
      next === "overview" ? window.location.pathname + window.location.search : `#${next}`,
    );
  };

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
  const { plan } = data;
  return (
    <div>
      <p role="status" className="visually-hidden">
        {data.narrative.headline}
      </p>
      <Masthead data={data} community={community} />
      <PlanTabs active={tab} onChange={choose} actions={<ExportActions data={data} />} />
      <Panel tab="overview" active={tab}>
        {community ? (
          <p className={styles.notice}>
            {t("communityNote")} <Link href="/">{t("myPlan")}</Link>
          </p>
        ) : null}
        {plan.severe ? (
          <p className={styles.severe}>
            {t("severeTitle")}: {data.narrative.items["health.severe_protocol"]?.why ?? ""}
          </p>
        ) : null}
        {plan.windows.cleanest === null ? <p className={styles.notice}>{t("noWindow")}</p> : null}
        <Timeline hours={plan.hours} windows={plan.windows} />
        <div className={styles.layout}>
          <div className={styles.mainCol}>
            <TopThree data={data} />
            {plan.stubbleSeason ? <p className="muted">{t("stubble")}</p> : null}
          </div>
          <DayNumbers totals={plan.totals} />
        </div>
      </Panel>
      <Panel tab="day" active={tab}>
        <PlanSections data={data} />
      </Panel>
      <Panel tab="swaps" active={tab}>
        <SwapsTable data={data} />
      </Panel>
      <Panel tab="ask" active={tab}>
        {askOpened || tab === "ask" ? (
          <AskPanel
            context={{ lat: data.place.lat, lon: data.place.lon, placeName: data.place.name, day: plan.day, profile }}
          />
        ) : null}
      </Panel>
    </div>
  );
}
