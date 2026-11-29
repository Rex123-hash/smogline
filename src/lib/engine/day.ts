import { categoryOf, indicativeAqi } from "@/lib/air/naqi";
import type { Forecast } from "@/lib/air/types";
import { INVERSION, STUBBLE_SEASON } from "@/lib/engine/constants";
import type { PlanDayChoice, TimelineHour } from "@/lib/engine/types";

const MS_PER_DAY = 86_400_000;

/** The place's local date and hour for an instant, using the forecast's UTC offset. */
export function localClock(
  now: Date,
  utcOffsetSeconds: number,
): { date: string; hour: number; month: number; day: number } {
  const local = new Date(now.getTime() + utcOffsetSeconds * 1000);
  return {
    date: local.toISOString().slice(0, 10),
    hour: local.getUTCHours(),
    month: local.getUTCMonth() + 1,
    day: local.getUTCDate(),
  };
}

/** The local calendar date of "today" or "tomorrow" at the place. */
export function planDate(now: Date, utcOffsetSeconds: number, day: PlanDayChoice): string {
  const shift = day === "tomorrow" ? MS_PER_DAY : 0;
  return localClock(new Date(now.getTime() + shift), utcOffsetSeconds).date;
}

/** True for the winter inversion hours, 10 pm to 9 am. */
export function isInversionHour(hour: number): boolean {
  return hour >= INVERSION.start || hour < INVERSION.end;
}

/** True between 15 Oct and 30 Nov, when crop-stubble smoke adds to north Indian smog. */
export function isStubbleSeason(month: number, day: number): boolean {
  const value = month * 100 + day;
  const from = STUBBLE_SEASON.from.month * 100 + STUBBLE_SEASON.from.day;
  const to = STUBBLE_SEASON.to.month * 100 + STUBBLE_SEASON.to.day;
  return value >= from && value <= to;
}

/**
 * The 24 timeline hours for one local date. Hours missing from the forecast stay in the strip
 * with null values, so the timeline always has 24 columns.
 */
export function dayHours(forecast: Forecast, date: string, currentHour: number | null): TimelineHour[] {
  const byHour = new Map(
    forecast.hours.filter((h) => h.time.startsWith(date)).map((h) => [Number(h.time.slice(11, 13)), h]),
  );
  return Array.from({ length: 24 }, (_, hour) => {
    const point = byHour.get(hour);
    const pm25 = point?.pm25 ?? null;
    const pm10 = point?.pm10 ?? null;
    const aqi = indicativeAqi(pm25, pm10);
    return {
      hour,
      pm25: pm25 === null ? null : Math.round(pm25),
      pm10: pm10 === null ? null : Math.round(pm10),
      aqi,
      category: aqi === null ? null : categoryOf(aqi),
      isPast: currentHour !== null && hour < currentHour,
      isInversion: isInversionHour(hour),
    };
  });
}
