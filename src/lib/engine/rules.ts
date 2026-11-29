import { MASK_REAL_WORLD_REDUCTION } from "@/lib/engine/constants";
import { changePct, type ExposureChange } from "@/lib/engine/exposure";
import type { EngineContext, Recommendation } from "@/lib/engine/types";

/** Share of outdoor PM2.5 still breathed behind a worn N95. */
export const MASK_RATIO = Math.round((1 - MASK_REAL_WORLD_REDUCTION) * 100) / 100;

/** Shared method line for N95 advice. */
export const MASK_METHOD = `N95s filter 95% of fine particles in lab tests. We assume ${Math.round(
  MASK_REAL_WORLD_REDUCTION * 100,
)}% in daily use, because masks leak at the edges.`;

type DoseFields = Omit<Recommendation, "impact" | "exposure">;

/**
 * Builds a recommendation whose impact is a dose cut computed from its exposure change, so the
 * number shown, the number Gemini sees and the number in the day total are always the same.
 */
export function doseRecommendation(
  ctx: EngineContext,
  fields: DoseFields,
  change: ExposureChange,
  note: (pct: number) => string,
  method: string,
): Recommendation {
  const pct = changePct(ctx.hours, change);
  return { ...fields, exposure: change, impact: { doseReductionPct: pct, note: note(pct), method } };
}

/** "the children", "the elder at home"… only for people who actually live there. */
export function whoIsHome(ctx: EngineContext): string {
  const { children, elderly } = ctx.profile.members;
  const parts = [
    children > 0 ? (children === 1 ? "your child" : "the children") : null,
    elderly > 0 ? (elderly === 1 ? "the elder at home" : "the elders at home") : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? parts.join(" and ") : "everyone";
}
