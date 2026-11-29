import type { AqiCategory } from "@/lib/air/naqi";
import type { ExposureChange } from "@/lib/engine/exposure";
import type { Profile } from "@/lib/profile/schema";

export type PlanDayChoice = "today" | "tomorrow";

/** One bar of the 24-hour timeline. */
export interface TimelineHour {
  hour: number;
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  category: AqiCategory | null;
  /** Already over (only on "today"). */
  isPast: boolean;
  /** Inside the winter inversion hours. */
  isInversion: boolean;
}

export interface TimeWindow {
  start: number;
  end: number;
  meanPm25: number;
  category: AqiCategory;
}

export interface DayWindows {
  cleanest: TimeWindow | null;
  worst: TimeWindow | null;
  medianPm25: number | null;
}

export type RecommendationCategory = "routine" | "indoor" | "swap" | "health";
export type Audience = "everyone" | "children" | "elderly" | "sensitive" | "commuter";

/** A time slot in whole hours (end exclusive), or "anytime". */
export type Slot = { start: number; end: number } | "anytime";

/** The measured effect of one recommendation. Every number here comes from tested code. */
export interface Impact {
  doseReductionPct?: number;
  co2SavedKgPerWeek?: number;
  /** One plain sentence with the headline number. */
  note: string;
  /** "How we calculated this": the inputs and formula behind the note. */
  method: string;
}

export interface Recommendation {
  /** Stable id, e.g. `indoor.ventilate_window`. */
  id: string;
  category: RecommendationCategory;
  slot: Slot;
  title: string;
  /** Rule-written explanation, used as is when the AI is unavailable. */
  detail: string;
  audience: Audience[];
  /** Health-critical for someone at home: ranked first. */
  critical: boolean;
  impact: Impact;
  /** The time-and-place change behind the dose number, when there is one. */
  exposure?: ExposureChange;
  /** For sustainable swaps: what changes from, and to. */
  swap?: { from: string; to: string };
}

/** Everything a rule module needs; built once per plan. */
export interface EngineContext {
  profile: Profile;
  hours: TimelineHour[];
  windows: DayWindows;
  /** First hour that can still be planned (current hour on today, 0 on tomorrow). */
  fromHour: number;
  severe: boolean;
}

export interface PlanTotals {
  doseReductionPct: number;
  co2SavedKgPerWeek: number;
  protects: string;
}

/** The deterministic plan. Gemini only adds words to it. */
export interface EnginePlan {
  day: PlanDayChoice;
  date: string;
  hours: TimelineHour[];
  aqiNow: number | null;
  windows: DayWindows;
  severe: boolean;
  stubbleSeason: boolean;
  recommendations: Recommendation[];
  sections: { health: string[]; routines: string[]; indoor: string[]; swaps: string[] };
  top: string[];
  totals: PlanTotals;
}
