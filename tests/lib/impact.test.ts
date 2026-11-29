import { describe, expect, it } from "vitest";
import { changePct, dayReductionPct, exposureDose, hourSpan, indoorDayDose, sleepHours } from "@/lib/engine/exposure";
import { co2PerWeek, co2Saved, commuteHours, inhaledDose, reductionPct, weeklyCommuteKm } from "@/lib/engine/impact";
import { flatDay, hoursFrom } from "../support/builders";

describe("impact maths", () => {
  it("inhaled dose = concentration × breathing rate × hours", () => {
    expect(inhaledDose(300, "brisk", 1)).toBe(480);
    expect(inhaledDose(100, "rest", 2)).toBe(100);
    expect(inhaledDose(-5, "light", 1)).toBe(0);
  });

  it("reductionPct rounds and clamps", () => {
    expect(reductionPct(310, 180)).toBe(42);
    expect(reductionPct(100, 150)).toBe(0);
    expect(reductionPct(0, 10)).toBe(0);
    expect(reductionPct(100, -10)).toBe(100);
  });

  it("commute km and CO2 per week", () => {
    const commute = { mode: "car" as const, distanceKm: 14, daysPerWeek: 5 };
    expect(weeklyCommuteKm(commute)).toBe(140);
    expect(weeklyCommuteKm({ ...commute, mode: "wfh" })).toBe(0);
    expect(co2PerWeek("car", 140)).toBe(23.8);
    expect(co2Saved(commute, "metro")).toBe(19.6);
    expect(co2Saved(commute, "car", 3)).toBe(15.9);
    expect(co2Saved({ ...commute, mode: "metro" }, "car")).toBe(0);
  });

  it("commute hours at the mode's speed", () => {
    expect(commuteHours({ mode: "car", distanceKm: 11, daysPerWeek: 5 })).toBe(0.5);
    expect(commuteHours({ mode: "wfh", distanceKm: 11, daysPerWeek: 5 })).toBe(0);
    expect(commuteHours({ mode: "car", distanceKm: 0, daysPerWeek: 5 })).toBe(0);
  });
});

describe("exposure", () => {
  const day = hoursFrom(Array.from({ length: 24 }, (_, h) => (h < 12 ? 300 : 100)));

  it("adds dose over the listed hours, skipping unknown ones", () => {
    expect(exposureDose(day, { hours: [6, 14], fraction: 1, ratio: 1, exertion: "light" })).toBe(400);
    expect(exposureDose(hoursFrom([null]), { hours: [0], fraction: 1, ratio: 1, exertion: "light" })).toBe(0);
  });

  it("changePct compares before and after", () => {
    const before = { hours: [6], fraction: 1, ratio: 1, exertion: "brisk" as const };
    expect(changePct(day, { before, after: { ...before, hours: [14] } })).toBe(67);
  });

  it("hourSpan wraps past midnight and sleep runs 10 pm to 6 am", () => {
    expect(hourSpan(23, 3)).toEqual([23, 0, 1]);
    expect(sleepHours()).toEqual([22, 23, 0, 1, 2, 3, 4, 5]);
  });

  it("the indoor day and the day total stay conservative", () => {
    expect(indoorDayDose(flatDay(100))).toBe(100 * 0.7 * (8 * 0.5 + 16 * 1));
    expect(dayReductionPct(day, [])).toBe(0);
    const before = { hours: [6], fraction: 1, ratio: 1, exertion: "brisk" as const };
    expect(dayReductionPct(day, [{ before, after: { ...before, hours: [14] } }])).toBeGreaterThan(0);
  });
});
