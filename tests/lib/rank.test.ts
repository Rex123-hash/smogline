import { describe, expect, it } from "vitest";
import { rankRecommendations, selectSections } from "@/lib/engine/rank";
import type { Recommendation } from "@/lib/engine/types";

const rec = (id: string, patch: Partial<Recommendation> = {}): Recommendation => ({
  id,
  category: "indoor",
  slot: "anytime",
  title: id,
  detail: id,
  audience: ["everyone"],
  critical: false,
  impact: { note: "n", method: "m" },
  ...patch,
});

describe("rankRecommendations", () => {
  it("puts health-critical items first, then the biggest dose cut, then CO2, then id", () => {
    const ranked = rankRecommendations([
      rec("b", { impact: { doseReductionPct: 10, note: "", method: "" } }),
      rec("a", { impact: { doseReductionPct: 10, note: "", method: "" } }),
      rec("big", { impact: { doseReductionPct: 60, note: "", method: "" } }),
      rec("co2", { impact: { co2SavedKgPerWeek: 5, note: "", method: "" } }),
      rec("health", { critical: true }),
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["health", "big", "a", "b", "co2"]);
  });
});

describe("selectSections", () => {
  it("caps the daily plan at eight, orders routines by time and swaps by CO2", () => {
    const daily = Array.from({ length: 10 }, (_, i) => rec(`indoor.${i}`));
    const routines = [
      rec("routine.late", { category: "routine", slot: { start: 18, end: 19 } }),
      rec("routine.early", { category: "routine", slot: { start: 7, end: 8 } }),
    ];
    const swapList = [
      rec("swap.small", { category: "swap", impact: { co2SavedKgPerWeek: 1, note: "", method: "" } }),
      rec("swap.big", { category: "swap", impact: { co2SavedKgPerWeek: 9, note: "", method: "" } }),
    ];
    const out = selectSections([...routines, ...daily, ...swapList]);
    expect(out.recommendations.filter((r) => r.category !== "swap")).toHaveLength(8);
    expect(out.sections.routines).toEqual(["routine.early", "routine.late"]);
    expect(out.sections.swaps).toEqual(["swap.big", "swap.small"]);
    expect(out.top).toEqual(["routine.late", "routine.early", "indoor.0"]);
  });
});
