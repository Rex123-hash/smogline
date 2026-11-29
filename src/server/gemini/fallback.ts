import "server-only";
import { categoryOf } from "@/lib/air/naqi";
import type { Narrative } from "@/lib/api/contracts";
import type { EnginePlan } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";

const CATEGORY_WORDS: Record<string, string> = {
  good: "Good",
  satisfactory: "Satisfactory",
  moderate: "Moderate",
  poor: "Poor",
  very_poor: "Very Poor",
  severe: "Severe",
};

function headline(plan: EnginePlan, place: string): string {
  if (plan.severe) return `Severe smog in ${place}: stay in and seal up`;
  const clean = plan.windows.cleanest;
  return clean
    ? `Cleanest air in ${place}: ${rangeLabel(clean.start, clean.end)}`
    : `Keep the windows shut in ${place}`;
}

function summary(plan: EnginePlan): string {
  const { cleanest, worst } = plan.windows;
  const parts: string[] = [];
  if (worst)
    parts.push(`PM2.5 is worst around ${rangeLabel(worst.start, worst.end)} at about ${worst.meanPm25} µg/m³.`);
  if (cleanest)
    parts.push(`It is lowest ${rangeLabel(cleanest.start, cleanest.end)}, at about ${cleanest.meanPm25} µg/m³.`);
  if (parts.length === 0) parts.push("There are not enough forecast hours left today to find a clean window.");
  if (plan.aqiNow !== null)
    parts.push(`Indicative AQI right now: ${plan.aqiNow} (${CATEGORY_WORDS[categoryOf(plan.aqiNow)] ?? ""}).`);
  return parts.slice(0, 2).join(" ");
}

/**
 * The rules engine's own words for a plan. Shown whenever Gemini is off, slow, or returns
 * something that fails validation, so the plan never depends on the model.
 */
export function fallbackNarrative(plan: EnginePlan, place: string): Narrative {
  return {
    headline: headline(plan, place),
    summary: summary(plan),
    items: Object.fromEntries(plan.recommendations.map((r) => [r.id, { title: r.title, why: r.detail }])),
  };
}
