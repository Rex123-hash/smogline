import { categoryOfPm25 } from "@/lib/air/naqi";
import { CLEAN_WINDOW_HOURS, DAYTIME, WORST_WINDOW_HOURS } from "@/lib/engine/constants";
import type { DayWindows, TimelineHour, TimeWindow } from "@/lib/engine/types";

/** Mean PM2.5 over [start, end), or null when any hour in the span is unknown. */
export function meanPm25(hours: readonly TimelineHour[], start: number, end: number): number | null {
  const span = hours.filter((h) => h.hour >= start && h.hour < end);
  if (span.length !== end - start || span.some((h) => h.pm25 === null)) return null;
  return span.reduce((sum, h) => sum + (h.pm25 ?? 0), 0) / span.length;
}

/** Median PM2.5 of the known hours, or null for an empty day. */
export function medianPm25(hours: readonly TimelineHour[]): number | null {
  const values = hours
    .map((h) => h.pm25)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  if (values.length === 0) return null;
  const mid = Math.floor(values.length / 2);
  const upper = values[mid] ?? 0;
  return values.length % 2 === 1 ? upper : ((values[mid - 1] ?? upper) + upper) / 2;
}

/**
 * Every complete window of `length` hours that starts at or after `fromHour` and fits inside
 * [earliest, latest). Windows with a missing hour are skipped.
 */
export function candidateWindows(
  hours: readonly TimelineHour[],
  length: number,
  fromHour: number,
  earliest: number = DAYTIME.start,
  latest: number = DAYTIME.end,
): TimeWindow[] {
  const found: TimeWindow[] = [];
  for (let start = Math.max(earliest, fromHour); start + length <= latest; start += 1) {
    const mean = meanPm25(hours, start, start + length);
    if (mean !== null)
      found.push({ start, end: start + length, meanPm25: Math.round(mean), category: categoryOfPm25(mean) });
  }
  return found;
}

/** The cleanest window (ties go to the earlier one), or null when none is left. */
export function cleanestWindow(candidates: readonly TimeWindow[]): TimeWindow | null {
  return candidates.reduce<TimeWindow | null>(
    (best, w) => (best === null || w.meanPm25 < best.meanPm25 ? w : best),
    null,
  );
}

/** The dirtiest window (ties go to the earlier one), or null when none is left. */
export function worstWindow(candidates: readonly TimeWindow[]): TimeWindow | null {
  return candidates.reduce<TimeWindow | null>(
    (worst, w) => (worst === null || w.meanPm25 > worst.meanPm25 ? w : worst),
    null,
  );
}

/**
 * Finds the cleanest 2-hour and worst 3-hour daytime windows (6 am to 10 pm) that are still ahead,
 * plus the day's median PM2.5 used by the ventilation rule.
 */
export function findWindows(hours: readonly TimelineHour[], fromHour: number): DayWindows {
  return {
    cleanest: cleanestWindow(candidateWindows(hours, CLEAN_WINDOW_HOURS, fromHour)),
    worst: worstWindow(candidateWindows(hours, WORST_WINDOW_HOURS, fromHour)),
    medianPm25: medianPm25(hours),
  };
}
