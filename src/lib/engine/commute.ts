import { categoryOfPm25 } from "@/lib/air/naqi";
import { COMMUTE_HOURS, VEHICLE_RATIO } from "@/lib/engine/constants";
import type { Exposure } from "@/lib/engine/exposure";
import { commuteHours } from "@/lib/engine/impact";
import { doseRecommendation, MASK_METHOD, MASK_RATIO } from "@/lib/engine/rules";
import type { EngineContext, Recommendation } from "@/lib/engine/types";
import { hourLabel } from "@/lib/format";
import type { CommuteMode } from "@/lib/profile/schema";

/** The commute both ways, as an exposure at the usual departure hours. */
export function commuteExposure(ctx: EngineContext, ratio: number): Exposure {
  return {
    hours: [COMMUTE_HOURS.out, COMMUTE_HOURS.back],
    fraction: Math.min(1, commuteHours(ctx.profile.commute)),
    ratio,
    exertion: ctx.profile.commute.mode === "walk_cycle" ? "brisk" : "light",
  };
}

const ADVICE: Record<Exclude<CommuteMode, "wfh">, { title: string; detail: string; method: string }> = {
  car: {
    title: "Drive with air recirculation on",
    detail:
      "Recirculation stops the fan pulling exhaust from the car ahead into the cabin. Keep windows up in traffic.",
    method: `Cabin air with recirculation on is assumed to be ${VEHICLE_RATIO.carRecirculation * 100}% of outdoor PM2.5, against ${VEHICLE_RATIO.carFreshAir * 100}% on fresh air.`,
  },
  two_wheeler: {
    title: "Wear an N95 under the helmet",
    detail: "On a two-wheeler you breathe traffic exhaust at nose height for the whole ride.",
    method: MASK_METHOD,
  },
  walk_cycle: {
    title: "Walk or cycle on side streets, with an N95",
    detail: "Air a block away from a main road carries much less exhaust, and you breathe harder when moving.",
    method: MASK_METHOD,
  },
  bus: {
    title: "Wear an N95 at the bus stop and on the bus",
    detail: "Bus stops sit right next to traffic, which is where commuters breathe the most exhaust.",
    method: MASK_METHOD,
  },
  metro: {
    title: "Wear an N95 on the walk to the metro",
    detail: "The metro coach is enclosed; the walk to the station along the road is the dirtiest part of the trip.",
    method: MASK_METHOD,
  },
};

/** One commute recommendation for the household's travel mode; none when working from home. */
export function commute(ctx: EngineContext): Recommendation | null {
  const { mode, daysPerWeek } = ctx.profile.commute;
  if (mode === "wfh" || daysPerWeek === 0 || commuteHours(ctx.profile.commute) === 0) return null;
  const advice = ADVICE[mode];
  const morning = ctx.hours.find((h) => h.hour === COMMUTE_HOURS.out)?.pm25 ?? null;
  const band =
    morning === null
      ? ""
      : ` At ${hourLabel(COMMUTE_HOURS.out)} PM2.5 is about ${morning} µg/m³ (${categoryOfPm25(morning).replace("_", " ")}).`;
  const before = commuteExposure(ctx, mode === "metro" ? VEHICLE_RATIO.metroCoach : 1);
  return doseRecommendation(
    ctx,
    {
      id: `routine.commute_${mode}`,
      category: "routine",
      slot: { start: COMMUTE_HOURS.out, end: COMMUTE_HOURS.out + 1 },
      title: advice.title,
      detail: `${advice.detail}${band}`,
      audience: ["commuter"],
      critical: false,
    },
    {
      before,
      after: { ...before, ratio: mode === "car" ? VEHICLE_RATIO.carRecirculation : before.ratio * MASK_RATIO },
    },
    (pct) => `Cuts your commute dose by about ${pct}%.`,
    advice.method,
  );
}
