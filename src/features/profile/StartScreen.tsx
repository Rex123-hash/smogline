"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Place } from "@/lib/air/types";
import { DEFAULT_PROFILE, type Profile } from "@/lib/profile/schema";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { AirPreview } from "@/features/location/AirPreview";
import { LocationSearch } from "@/features/location/LocationSearch";
import { Icon } from "@/components/ui/Icon";
import { IntakeBox } from "@/features/profile/IntakeBox";
import { StartAside } from "@/features/profile/StartAside";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { loadPlace, loadProfile, savePlace, saveProfile } from "@/features/profile/storage";
import { planHref } from "@/features/plan/planHref";
import styles from "./StartScreen.module.css";

/** The first screen is the tool itself: where you are, who's at home, and one button. */
export function StartScreen() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [place, setPlace] = useState<Place | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    // Restore what this browser remembered, after hydration so server and client render the same.
    /* eslint-disable react-hooks/set-state-in-effect */
    setPlace(loadPlace());
    const stored = loadProfile();
    if (stored) setProfile(stored);
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const choosePlace = (p: Place) => {
    setPlace(p);
    setError(null);
    savePlace(p);
  };

  const makePlan = () => {
    if (!place) {
      setError(t("choosePlaceFirst"));
      return;
    }
    const final = { ...profile, language };
    saveProfile(final);
    router.push(planHref(place, "today"));
  };

  return (
    <div className={styles.grid}>
      <div className={styles.main}>
        <section aria-labelledby="where-title" className={styles.block}>
          <h2 id="where-title" className={styles.heading}>
            <span className={styles.step} aria-hidden="true">
              1
            </span>
            <Icon name="pin" />
            {t("whereTitle")}
          </h2>
          <LocationSearch key={restored ? "restored" : "initial"} place={place} onSelect={choosePlace} />
        </section>
        <section aria-labelledby="who-title" className={styles.block}>
          <h2 id="who-title" className={styles.heading}>
            <span className={styles.step} aria-hidden="true">
              2
            </span>
            <Icon name="people" />
            {t("whoTitle")}
          </h2>
          <IntakeBox
            onProfile={(p) => {
              setProfile(p);
              setFormKey((k) => k + 1);
            }}
          />
          <ProfileForm key={formKey} profile={profile} onChange={setProfile} onSubmit={makePlan} error={error} />
        </section>
      </div>
      <aside className={styles.side} aria-label={t("getTitle")}>
        {place ? <AirPreview place={place} /> : null}
        <StartAside />
      </aside>
    </div>
  );
}
