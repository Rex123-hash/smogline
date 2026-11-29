import { categoryOfPm25, type AqiCategory } from "@/lib/air/naqi";
import { DAYTIME, type Exertion } from "@/lib/engine/constants";
import { commuteExposure } from "@/lib/engine/commute";
import { exposureDose, hourSpan } from "@/lib/engine/exposure";
import { co2Saved, reductionPct } from "@/lib/engine/impact";
import type { EngineContext, TimelineHour } from "@/lib/engine/types";
import { candidateWindows, cleanestWindow } from "@/lib/engine/windows";
import { hourLabel, rangeLabel } from "@/lib/format";
import type { CommuteMode } from "@/lib/profile/schema";

/**
 * What-if calculations the Ask assistant can call as tools. Gemini chooses which one to run and
 * with what arguments; the numbers always come from here.
 */

export const ACTIVITIES = {
  walk: "brisk",
  play: "brisk",
  exercise: "brisk",
  errand: "light",
  sit_outside: "rest",
} as const;
export type Activity = keyof typeof ACTIVITIES;

/** PM2.5 and category for each known hour in [from, to). */
export function hourlyAir(
  hours: readonly TimelineHour[],
  from: number,
  to: number,
): { time: string; pm25: number; category: AqiCategory }[] {
  return hours
    .filter((h) => h.hour >= from && h.hour < to && h.pm25 !== null)
    .map((h) => ({ time: hourLabel(h.hour), pm25: h.pm25 ?? 0, category: categoryOfPm25(h.pm25 ?? 0) }));
}

/** The cleanest window of `duration` hours between `earliest` and `latest`, still ahead of `fromHour`. */
export function bestWindowFor(
  hours: readonly TimelineHour[],
  duration: number,
  fromHour: number,
  earliest: number = DAYTIME.start,
  latest: number = DAYTIME.end,
): { window: string; meanPm25: number; category: AqiCategory } | { none: string } {
  const best = cleanestWindow(candidateWindows(hours, duration, fromHour, earliest, latest));
  if (best === null) return { none: "No complete window of that length is left in that span." };
  return { window: rangeLabel(best.start, best.end), meanPm25: best.meanPm25, category: best.category };
}

/** Compares doing the same activity at two start times: dose at each and the percentage difference. */
export function compareTimes(
  hours: readonly TimelineHour[],
  activity: Activity,
  duration: number,
  startA: number,
  startB: number,
): {
  optionA: { time: string; doseUg: number };
  optionB: { time: string; doseUg: number };
  cleaner: string;
  lessSmokePct: number;
} {
  const exertion: Exertion = ACTIVITIES[activity];
  const dose = (start: number) =>
    Math.round(exposureDose(hours, { hours: hourSpan(start, duration), fraction: 1, ratio: 1, exertion }));
  const a = dose(startA);
  const b = dose(startB);
  const [low, high] = a <= b ? [a, b] : [b, a];
  return {
    optionA: { time: hourLabel(startA), doseUg: a },
    optionB: { time: hourLabel(startB), doseUg: b },
    cleaner: hourLabel(a <= b ? startA : startB),
    lessSmokePct: reductionPct(high, low),
  };
}

/** CO2 saved per week and commute dose change for switching the household commute to another mode. */
export function commuteSwitch(
  ctx: EngineContext,
  to: CommuteMode,
): { from: CommuteMode; to: CommuteMode; co2SavedKgPerWeek: number; commuteDoseChangePct: number } {
  const ratioFor = (mode: CommuteMode) => (mode === "metro" ? 0.5 : mode === "car" ? 0.6 : 1);
  const before = exposureDose(ctx.hours, commuteExposure(ctx, ratioFor(ctx.profile.commute.mode)));
  const after = exposureDose(ctx.hours, commuteExposure(ctx, ratioFor(to)));
  const change = before <= 0 ? 0 : Math.round(((after - before) / before) * 100);
  return {
    from: ctx.profile.commute.mode,
    to,
    co2SavedKgPerWeek: co2Saved(ctx.profile.commute, to),
    commuteDoseChangePct: change,
  };
}
