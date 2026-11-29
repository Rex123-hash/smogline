"use client";

import { Check } from "@/components/ui/Check";
import { NumberStepper } from "@/components/ui/NumberStepper";
import { Segmented } from "@/components/ui/Segmented";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { COMMUTE_MODES, COOKING_FUELS, HEATING, OUTDOOR_HABITS, type Profile } from "@/lib/profile/schema";
import styles from "./ProfileForm.module.css";

interface StepProps {
  profile: Profile;
  update: (next: Profile) => void;
}

/** Step 1: who lives here, who needs extra care, and their regular time outdoors. */
export function HouseholdStep({ profile, update }: StepProps) {
  const { t } = useLanguage();
  const members = (key: keyof Profile["members"], min: number) => (
    <NumberStepper
      label={t(key)}
      value={profile.members[key]}
      min={min}
      max={10}
      decreaseLabel={t("decrease", { what: t(key) })}
      increaseLabel={t("increase", { what: t(key) })}
      onChange={(v) => update({ ...profile, members: { ...profile.members, [key]: v } })}
    />
  );
  const sensitive = (key: keyof Profile["sensitive"], label: string) => (
    <Check
      label={label}
      checked={profile.sensitive[key]}
      onChange={(v) => update({ ...profile, sensitive: { ...profile.sensitive, [key]: v } })}
    />
  );
  const toggleHabit = (habit: (typeof OUTDOOR_HABITS)[number], on: boolean) =>
    update({
      ...profile,
      outdoorHabits: on ? [...profile.outdoorHabits, habit] : profile.outdoorHabits.filter((h) => h !== habit),
    });
  return (
    <>
      <div className={styles.row}>
        {members("adults", 1)}
        {members("children", 0)}
        {members("elderly", 0)}
      </div>
      <fieldset className={styles.group}>
        <legend>{t("sensitiveLegend")}</legend>
        {sensitive("asthmaOrCopd", t("asthma"))}
        {sensitive("heartCondition", t("heart"))}
        {sensitive("pregnancy", t("pregnancy"))}
      </fieldset>
      <fieldset className={styles.group}>
        <legend>{t("habitsLegend")}</legend>
        {OUTDOOR_HABITS.map((habit) => (
          <Check
            key={habit}
            label={t(`habit_${habit}`)}
            checked={profile.outdoorHabits.includes(habit)}
            onChange={(on) => toggleHabit(habit, on)}
          />
        ))}
      </fieldset>
    </>
  );
}

/** Step 2: how the household gets to work, and how far. */
export function CommuteStep({ profile, update }: StepProps) {
  const { t } = useLanguage();
  const commute = (patch: Partial<Profile["commute"]>) =>
    update({ ...profile, commute: { ...profile.commute, ...patch } });
  return (
    <>
      <Segmented
        legend={t("modeLegend")}
        value={profile.commute.mode}
        options={COMMUTE_MODES.map((m) => ({ value: m, label: t(`mode_${m}`) }))}
        onChange={(mode) => commute({ mode })}
      />
      {profile.commute.mode === "wfh" ? null : (
        <div className={styles.row}>
          <NumberStepper
            label={t("distance")}
            value={profile.commute.distanceKm}
            min={0}
            max={100}
            decreaseLabel={t("decrease", { what: t("distance") })}
            increaseLabel={t("increase", { what: t("distance") })}
            onChange={(distanceKm) => commute({ distanceKm })}
          />
          <NumberStepper
            label={t("days")}
            value={profile.commute.daysPerWeek}
            min={0}
            max={7}
            decreaseLabel={t("decrease", { what: t("days") })}
            increaseLabel={t("increase", { what: t("days") })}
            onChange={(daysPerWeek) => commute({ daysPerWeek })}
          />
        </div>
      )}
    </>
  );
}

/** Step 3: purifier, cooking fuel and heating. */
export function HomeStep({ profile, update }: StepProps) {
  const { t } = useLanguage();
  const home = (patch: Partial<Profile["home"]>) => update({ ...profile, home: { ...profile.home, ...patch } });
  return (
    <>
      <Check
        label={t("purifier")}
        checked={profile.home.hasPurifier}
        onChange={(hasPurifier) => home({ hasPurifier })}
      />
      <Segmented
        legend={t("cookLegend")}
        value={profile.home.cooksWith}
        options={COOKING_FUELS.map((f) => ({ value: f, label: t(`fuel_${f}`) }))}
        onChange={(cooksWith) => home({ cooksWith })}
      />
      <Segmented
        legend={t("heatLegend")}
        value={profile.home.heating}
        options={HEATING.map((h) => ({ value: h, label: t(`heat_${h}`) }))}
        onChange={(heating) => home({ heating })}
      />
    </>
  );
}
