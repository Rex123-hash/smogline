import { MAX_PLAN_ITEMS, TOP_ITEMS } from "@/lib/engine/constants";
import type { EnginePlan, Recommendation } from "@/lib/engine/types";

const slotStart = (r: Recommendation): number => (r.slot === "anytime" ? 99 : r.slot.start);

/**
 * Orders recommendations: health-critical first, then the biggest dose cut, then the most CO2
 * saved. Ties fall back to the id so the order is always the same for the same inputs.
 */
export function rankRecommendations(list: readonly Recommendation[]): Recommendation[] {
  return [...list].sort(
    (a, b) =>
      Number(b.critical) - Number(a.critical) ||
      (b.impact.doseReductionPct ?? -1) - (a.impact.doseReductionPct ?? -1) ||
      (b.impact.co2SavedKgPerWeek ?? -1) - (a.impact.co2SavedKgPerWeek ?? -1) ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Splits a ranked list into the plan's named sections. At most eight timed and indoor items make
 * the plan; routines read in time order, swaps by CO2 saved; the top three lead the page.
 */
export function selectSections(
  ranked: readonly Recommendation[],
): Pick<EnginePlan, "sections" | "top" | "recommendations"> {
  const daily = ranked.filter((r) => r.category !== "swap").slice(0, MAX_PLAN_ITEMS);
  const swapList = ranked
    .filter((r) => r.category === "swap")
    .sort((a, b) => (b.impact.co2SavedKgPerWeek ?? 0) - (a.impact.co2SavedKgPerWeek ?? 0) || a.id.localeCompare(b.id));
  const ids = (category: Recommendation["category"]) => daily.filter((r) => r.category === category);
  return {
    recommendations: [...daily, ...swapList],
    top: daily.slice(0, TOP_ITEMS).map((r) => r.id),
    sections: {
      health: ids("health").map((r) => r.id),
      routines: [...ids("routine")].sort((a, b) => slotStart(a) - slotStart(b)).map((r) => r.id),
      indoor: ids("indoor").map((r) => r.id),
      swaps: swapList.map((r) => r.id),
    },
  };
}
