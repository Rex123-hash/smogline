import { isPoorOrWorse } from "@/lib/air/naqi";
import { INDOOR_RATIO, MIN_MOVE_GAIN, USUAL_SLOTS } from "@/lib/engine/constants";
import { hourSpan, type Exposure } from "@/lib/engine/exposure";
import { doseRecommendation, MASK_METHOD, MASK_RATIO } from "@/lib/engine/rules";
import type { EngineContext, Recommendation } from "@/lib/engine/types";
import { candidateWindows, cleanestWindow, meanPm25 } from "@/lib/engine/windows";
import { hourLabel, rangeLabel } from "@/lib/format";

type MovableHabit = "morning_walk" | "evening_play";

const MOVABLE: Record<MovableHabit, { name: string; audience: Recommendation["audience"] }> = {
  morning_walk: { name: "morning walk", audience: ["everyone"] },
  evening_play: { name: "outdoor play", audience: ["children"] },
};

function usualExposure(habit: keyof typeof USUAL_SLOTS, ratio = 1): Exposure {
  const slot = USUAL_SLOTS[habit];
  return { hours: hourSpan(slot.start, slot.hours), fraction: 1, ratio, exertion: slot.exertion };
}

/** Move a walk or play session to the cleanest daytime slot of the same length, or indoors on a Severe day. */
export function moveActivity(ctx: EngineContext, habit: MovableHabit): Recommendation | null {
  const slot = USUAL_SLOTS[habit];
  const usualMean = meanPm25(ctx.hours, slot.start, slot.start + slot.hours);
  const best = cleanestWindow(candidateWindows(ctx.hours, slot.hours, ctx.fromHour));
  if (usualMean === null || best === null) return null;
  const { name, audience } = MOVABLE[habit];
  const before = usualExposure(habit);
  const method = `Dose = PM2.5 × breathing rate × hours. Usual ${hourLabel(slot.start)} slot: ${Math.round(usualMean)} µg/m³; best slot: ${best.meanPm25} µg/m³.`;
  if (ctx.severe && best.category === "severe") {
    return doseRecommendation(
      ctx,
      {
        id: `routine.${habit}_indoors`,
        category: "routine",
        slot: "anytime",
        title: `Keep the ${name} indoors today`,
        detail: `Even the cleanest hour is Severe today, so stairs, yoga or games indoors beat any time outside.`,
        audience,
        critical: false,
      },
      { before, after: { ...before, ratio: INDOOR_RATIO.windowsClosed } },
      (pct) => `Indoors with windows shut cuts the ${name}'s dose by about ${pct}%.`,
      `${method} Indoors with windows shut is about ${INDOOR_RATIO.windowsClosed * 100}% of outdoor air.`,
    );
  }
  if (best.meanPm25 > usualMean * (1 - MIN_MOVE_GAIN)) return null;
  return doseRecommendation(
    ctx,
    {
      id: `routine.${habit}_move`,
      category: "routine",
      slot: { start: best.start, end: best.end },
      title: `Move the ${name} to ${rangeLabel(best.start, best.end)}`,
      detail: `At ${hourLabel(slot.start)} PM2.5 is about ${Math.round(usualMean)} µg/m³; at ${hourLabel(best.start)} it is about ${best.meanPm25}. Same ${name}, cleaner air.`,
      audience,
      critical: false,
    },
    { before, after: { ...before, hours: hourSpan(best.start, slot.hours) } },
    (pct) => `Cuts the ${name}'s PM2.5 dose by about ${pct}%.`,
    method,
  );
}

/** The school walk must stay at 7–9 am; on a Poor-or-worse morning, recommend N95s and a quieter lane. */
export function schoolWalk(ctx: EngineContext): Recommendation | null {
  const slot = USUAL_SLOTS.school_walk;
  const mean = meanPm25(ctx.hours, slot.start, slot.start + slot.hours);
  const hour = ctx.hours.find((h) => h.hour === slot.start);
  if (mean === null || !hour?.category || !isPoorOrWorse(hour.category)) return null;
  const before = usualExposure("school_walk");
  return doseRecommendation(
    ctx,
    {
      id: "routine.school_walk_mask",
      category: "routine",
      slot: { start: slot.start, end: slot.start + slot.hours },
      title: `School walk at ${hourLabel(slot.start)}: N95 masks and the quieter lane`,
      detail: `School can't start later, so protect the walk instead: well-fitted child-size N95s and a lane away from the main road. PM2.5 then is about ${Math.round(mean)} µg/m³.`,
      audience: ["children"],
      critical: ctx.severe,
    },
    { before, after: { ...before, ratio: MASK_RATIO } },
    (pct) => `A well-fitted N95 cuts the walk's dose by about ${pct}%.`,
    MASK_METHOD,
  );
}

/** Outdoor work can't move, so mask up and take breaks indoors during the worst window. */
export function outdoorWork(ctx: EngineContext): Recommendation | null {
  const worst = ctx.windows.worst;
  if (worst === null || !isPoorOrWorse(worst.category)) return null;
  const before: Exposure = {
    hours: hourSpan(worst.start, worst.end - worst.start),
    fraction: 1,
    ratio: 1,
    exertion: "light",
  };
  return doseRecommendation(
    ctx,
    {
      id: "routine.outdoor_work_mask",
      category: "routine",
      slot: { start: worst.start, end: worst.end },
      title: `At work outside: N95 on, breaks indoors ${rangeLabel(worst.start, worst.end)}`,
      detail: `${rangeLabel(worst.start, worst.end)} is the dirtiest stretch today at about ${worst.meanPm25} µg/m³.`,
      audience: ["everyone"],
      critical: false,
    },
    { before, after: { ...before, ratio: MASK_RATIO } },
    (pct) => `Cuts the dose during the worst hours by about ${pct}%.`,
    MASK_METHOD,
  );
}

/** Batch errands into one trip during the cleanest window instead of the worst one. */
export function errands(ctx: EngineContext): Recommendation | null {
  const { cleanest, worst } = ctx.windows;
  if (cleanest === null || worst === null || cleanest.meanPm25 >= worst.meanPm25) return null;
  const before: Exposure = { hours: [worst.start], fraction: 1, ratio: 1, exertion: "light" };
  return doseRecommendation(
    ctx,
    {
      id: "routine.errands_window",
      category: "routine",
      slot: { start: cleanest.start, end: cleanest.end },
      title: `Do the day's errands in one trip, ${rangeLabel(cleanest.start, cleanest.end)}`,
      detail: `One trip instead of several means fewer kilometres and less time outside, and this is the cleanest stretch of the day.`,
      audience: ["everyone"],
      critical: false,
    },
    { before, after: { ...before, hours: [cleanest.start] } },
    (pct) => `An hour out now instead of at ${hourLabel(worst.start)} means about ${pct}% less smoke breathed in.`,
    `Cleanest window ${cleanest.meanPm25} µg/m³ vs worst window ${worst.meanPm25} µg/m³, one hour of light activity.`,
  );
}

/** All routine recommendations that apply to this household today. */
export function routines(ctx: EngineContext): Recommendation[] {
  const habits = new Set(ctx.profile.outdoorHabits);
  return [
    habits.has("morning_walk") ? moveActivity(ctx, "morning_walk") : null,
    habits.has("school_walk") && ctx.profile.members.children > 0 ? schoolWalk(ctx) : null,
    habits.has("evening_play") ? moveActivity(ctx, "evening_play") : null,
    habits.has("outdoor_work") ? outdoorWork(ctx) : null,
    errands(ctx),
  ].filter((r): r is Recommendation => r !== null);
}
