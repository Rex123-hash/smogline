import { describe, expect, it } from "vitest";
import { bestWindowFor, commuteSwitch, compareTimes, hourlyAir } from "@/lib/engine/simulate";
import { contextFor, delhiDay } from "../support/builders";

describe("what-if tools", () => {
  const day = delhiDay();

  it("lists hourly PM2.5 with categories", () => {
    expect(hourlyAir(day, 13, 15)).toEqual([
      { time: "1 pm", pm25: 171, category: "very_poor" },
      { time: "2 pm", pm25: 160, category: "very_poor" },
    ]);
  });

  it("finds the best window for a duration, or says none is left", () => {
    expect(bestWindowFor(day, 1, 0)).toEqual({ window: "2–3 pm", meanPm25: 160, category: "very_poor" });
    expect(bestWindowFor(day, 3, 20, 6, 22)).toEqual({
      none: "No complete window of that length is left in that span.",
    });
  });

  it("compares the same activity at two times", () => {
    expect(compareTimes(day, "walk", 1, 7, 14)).toEqual({
      optionA: { time: "7 am", doseUg: 557 },
      optionB: { time: "2 pm", doseUg: 256 },
      cleaner: "2 pm",
      lessSmokePct: 54,
    });
    expect(compareTimes(day, "errand", 1, 14, 7).cleaner).toBe("2 pm");
  });

  it("works out a commute switch", () => {
    const ctx = contextFor(day, { commute: { mode: "car", distanceKm: 14, daysPerWeek: 5 } });
    expect(commuteSwitch(ctx, "metro")).toMatchObject({
      from: "car",
      to: "metro",
      co2SavedKgPerWeek: 19.6,
      commuteDoseChangePct: -17,
    });
    expect(
      commuteSwitch(contextFor(day, { commute: { mode: "wfh", distanceKm: 0, daysPerWeek: 0 } }), "car")
        .commuteDoseChangePct,
    ).toBe(0);
  });
});
