import { BREATHING_M3_PER_H, INDOOR_RATIO, SLEEP, type Exertion } from "@/lib/engine/constants";
import { reductionPct } from "@/lib/engine/impact";
import type { TimelineHour } from "@/lib/engine/types";

/** Time spent somewhere: which hours, what share of each hour, the PM2.5 ratio to outdoor air, and how hard you breathe. */
export interface Exposure {
  hours: number[];
  /** Share of each listed hour spent there (a 30-minute commute is 0.5). */
  fraction: number;
  /** Ratio of the PM2.5 breathed to outdoor PM2.5 (1 outdoors, 0.7 indoors with windows shut, 0.4 behind an N95). */
  ratio: number;
  exertion: Exertion;
}

/** A recommendation's before and after, used for its own impact and for the day total. */
export interface ExposureChange {
  before: Exposure;
  after: Exposure;
}

const pm25At = (day: readonly TimelineHour[], hour: number): number | null =>
  day.find((h) => h.hour === ((hour % 24) + 24) % 24)?.pm25 ?? null;

/** Inhaled PM2.5 (µg) for an exposure on this day. Unknown hours add nothing. */
export function exposureDose(day: readonly TimelineHour[], exposure: Exposure): number {
  const rate = BREATHING_M3_PER_H[exposure.exertion];
  return exposure.hours.reduce((sum, hour) => {
    const pm25 = pm25At(day, hour);
    return pm25 === null ? sum : sum + pm25 * exposure.ratio * rate * exposure.fraction;
  }, 0);
}

/** Percentage of dose a change removes, rounded to a whole number. */
export function changePct(day: readonly TimelineHour[], change: ExposureChange): number {
  return reductionPct(exposureDose(day, change.before), exposureDose(day, change.after));
}

/** Consecutive hours from `start` for `count` hours, wrapping past midnight. */
export function hourSpan(start: number, count: number): number[] {
  return Array.from({ length: Math.max(0, Math.ceil(count)) }, (_, i) => (start + i) % 24);
}

/** Hours asleep, 10 pm to 6 am. */
export function sleepHours(): number[] {
  return hourSpan(SLEEP.start, (24 - SLEEP.start + SLEEP.end) % 24);
}

/** A whole day indoors with windows shut: resting while asleep, light activity otherwise. */
export function indoorDayDose(day: readonly TimelineHour[]): number {
  const sleep = new Set(sleepHours());
  return day.reduce((sum, h) => {
    if (h.pm25 === null) return sum;
    const rate = BREATHING_M3_PER_H[sleep.has(h.hour) ? "rest" : "light"];
    return sum + h.pm25 * INDOOR_RATIO.windowsClosed * rate;
  }, 0);
}

/**
 * Estimated cut in one adult's daily PM2.5 dose if every change is followed. The indoor day is
 * added unchanged to both sides, which keeps the figure conservative.
 */
export function dayReductionPct(day: readonly TimelineHour[], changes: readonly ExposureChange[]): number {
  const base = indoorDayDose(day);
  const before = changes.reduce((sum, c) => sum + exposureDose(day, c.before), base);
  const after = changes.reduce((sum, c) => sum + exposureDose(day, c.after), base);
  return reductionPct(before, after);
}
