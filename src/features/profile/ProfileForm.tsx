"use client";

import { useRef, useState } from "react";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { CommuteStep, HomeStep, HouseholdStep } from "@/features/profile/steps";
import type { MessageKey } from "@/lib/i18n";
import type { Profile } from "@/lib/profile/schema";
import styles from "./ProfileForm.module.css";

const STEPS: { title: MessageKey; Body: typeof HouseholdStep }[] = [
  { title: "stepHousehold", Body: HouseholdStep },
  { title: "stepCommute", Body: CommuteStep },
  { title: "stepHome", Body: HomeStep },
];

interface Props {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onSubmit: () => void;
  error: string | null;
}

/**
 * "Who's at home?" in three short steps. Every field has a default, so "Make my plan" works from
 * step 1. Moving between steps puts focus on the new step's heading for keyboard and screen-reader users.
 */
export function ProfileForm({ profile, onChange, onSubmit, error }: Props) {
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = STEPS[step] ?? STEPS[0];
  const go = (next: number) => {
    setStep(next);
    window.requestAnimationFrame(() => heading.current?.focus());
  };
  if (!current) return null;
  const { Body } = current;
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      aria-describedby={error ? "plan-form-error" : undefined}
      noValidate
    >
      <p className={`smallcaps ${styles.progress}`}>{t("stepOf", { n: step + 1 })}</p>
      <ol className={styles.stepNav} aria-label={t("whoTitle")}>
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? "step" : undefined}>
            {t(s.title)}
          </li>
        ))}
      </ol>
      <h3 ref={heading} tabIndex={-1} className={styles.stepTitle}>
        {t(current.title)}
      </h3>
      <Body profile={profile} update={onChange} />
      {error ? (
        <p id="plan-form-error" role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        {step > 0 ? (
          <button type="button" className={styles.secondary} onClick={() => go(step - 1)}>
            {t("back")}
          </button>
        ) : null}
        {step < STEPS.length - 1 ? (
          <button type="button" className={styles.secondary} onClick={() => go(step + 1)}>
            {t("next")}
          </button>
        ) : null}
        <button type="submit" className={styles.primary}>
          {t("makePlan")}
        </button>
      </div>
    </form>
  );
}
