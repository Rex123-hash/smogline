import { categoryOfPm25, indicativeAqi } from "@/lib/air/naqi";
import type { Forecast } from "@/lib/air/types";
import { SEVERE_AQI } from "@/lib/engine/constants";
import { commute } from "@/lib/engine/commute";
import { dayHours, isStubbleSeason, localClock, planDate } from "@/lib/engine/day";
import { dayReductionPct } from "@/lib/engine/exposure";
import { health } from "@/lib/engine/health";
import { indoor } from "@/lib/engine/indoor";
import { rankRecommendations, selectSections } from "@/lib/engine/rank";
import { routines } from "@/lib/engine/routines";
import { swaps } from "@/lib/engine/swaps";
import type { EngineContext, EnginePlan, PlanDayChoice, PlanTotals, Recommendation } from "@/lib/engine/types";
import { findWindows } from "@/lib/engine/windows";
import type { Profile } from "@/lib/profile/schema";

export interface PlanInput {
  forecast: Forecast;
  profile: Profile;
  /** Passed in, never read from the clock, so the engine stays pure and testable. */
  now: Date;
  day: PlanDayChoice;
}

/** "2 children, 1 elder, someone with asthma": who the plan protects, without names. */
export function protects(profile: Profile): string {
  const { children, elderly, adults } = profile.members;
  const s = profile.sensitive;
  const parts = [
    children > 0 ? `${children} ${children === 1 ? "child" : "children"}` : null,
    elderly > 0 ? `${elderly} ${elderly === 1 ? "elder" : "elders"}` : null,
    s.asthmaOrCopd ? "someone with asthma or COPD" : null,
    s.heartCondition ? "someone with a heart condition" : null,
    s.pregnancy ? "a pregnancy" : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? parts.join(", ") : `${adults} ${adults === 1 ? "adult" : "adults"}`;
}

function totals(ctx: EngineContext, chosen: readonly Recommendation[]): PlanTotals {
  const changes = chosen.filter((r) => r.category !== "swap").flatMap((r) => (r.exposure ? [r.exposure] : []));
  const co2 = chosen.reduce((max, r) => Math.max(max, r.impact.co2SavedKgPerWeek ?? 0), 0);
  return {
    doseReductionPct: dayReductionPct(ctx.hours, changes),
    co2SavedKgPerWeek: co2,
    protects: protects(ctx.profile),
  };
}

/** True when the day is Severe: by the median hour, by the cleanest window, or right now. */
function isSevereDay(ctx: Omit<EngineContext, "severe">, aqiNow: number | null, today: boolean): boolean {
  const { medianPm25, cleanest } = ctx.windows;
  return (
    (medianPm25 !== null && categoryOfPm25(medianPm25) === "severe") ||
    cleanest?.category === "severe" ||
    (today && aqiNow !== null && aqiNow >= SEVERE_AQI)
  );
}

/** The context every rule reads: the day's hours, its windows, where planning starts, and whether it is Severe. */
export function planContext({
  forecast,
  profile,
  now,
  day,
}: PlanInput): EngineContext & { date: string; aqiNow: number | null } {
  const clock = localClock(now, forecast.utcOffsetSeconds);
  const today = day === "today";
  const date = planDate(now, forecast.utcOffsetSeconds, day);
  const hours = dayHours(forecast, date, today ? clock.hour : null);
  const fromHour = today ? clock.hour : 0;
  const base = { profile, hours, windows: findWindows(hours, fromHour), fromHour };
  const aqiNow = indicativeAqi(forecast.current.pm25, forecast.current.pm10);
  return { ...base, severe: isSevereDay(base, aqiNow, today), date, aqiNow };
}

/**
 * Builds the whole deterministic plan: the day's 24 hours, the cleanest and worst windows, every
 * applicable recommendation with its impact, ranked and split into the plan's sections.
 */
export function buildPlan(input: PlanInput): EnginePlan {
  const { date, aqiNow, ...ctx } = planContext(input);
  const all = [...health(ctx), ...routines(ctx), commute(ctx), ...indoor(ctx), ...swaps(ctx)].filter(
    (r): r is Recommendation => r !== null,
  );
  const picked = selectSections(rankRecommendations(all));
  const [, month, dayOfMonth] = date.split("-").map(Number);
  return {
    day: input.day,
    date,
    hours: ctx.hours,
    aqiNow,
    windows: ctx.windows,
    severe: ctx.severe,
    stubbleSeason: isStubbleSeason(month ?? 0, dayOfMonth ?? 0),
    ...picked,
    totals: totals(ctx, picked.recommendations),
  };
}

export type { EnginePlan, Recommendation, PlanDayChoice, TimelineHour } from "@/lib/engine/types";
