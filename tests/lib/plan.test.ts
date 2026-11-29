import { describe, expect, it } from "vitest";
import { forecastSchema } from "@/lib/air/types";
import { buildPlan, protects } from "@/lib/engine";
import { COMMUNITY_PROFILE, DEFAULT_PROFILE, type Profile } from "@/lib/profile/schema";
import fixture from "@/server/fixtures/delhi-nov.json";

const forecast = forecastSchema.parse(fixture);
/** 28 Nov 2026, 06:30 IST: early morning in Delhi on the fixture's first day. */
const EARLY = new Date("2026-11-28T01:00:00Z");

const neha: Profile = {
  ...DEFAULT_PROFILE,
  members: { adults: 2, children: 2, elderly: 1 },
  sensitive: { asthmaOrCopd: true, heartCondition: false, pregnancy: false },
  commute: { mode: "car", distanceKm: 14, daysPerWeek: 5 },
  outdoorHabits: ["morning_walk", "school_walk", "evening_play"],
};

describe("buildPlan on a Delhi November day", () => {
  const plan = buildPlan({ forecast, profile: neha, now: EARLY, day: "today" });

  it("plans the place's local date with 24 hours and the cleanest afternoon window", () => {
    expect(plan.date).toBe("2026-11-28");
    expect(plan.hours).toHaveLength(24);
    expect(plan.windows.cleanest).toMatchObject({ start: 14, end: 16 });
    expect(plan.windows.worst?.start).toBeGreaterThanOrEqual(6);
  });

  it("puts health-critical items first for a home with asthma and an elder", () => {
    expect(plan.top[0]).toMatch(/^health\./);
    expect(plan.sections.health).toContain("health.sensitive_indoors");
  });

  it("fills all three asked-for sections and keeps the daily plan to eight items", () => {
    expect(plan.sections.routines.length).toBeGreaterThan(0);
    expect(plan.sections.indoor.length).toBeGreaterThan(0);
    expect(plan.sections.swaps).toContain("swap.car_to_metro");
    expect(plan.recommendations.filter((r) => r.category !== "swap").length).toBeLessThanOrEqual(8);
  });

  it("gives every recommendation an impact note and a method", () => {
    for (const r of plan.recommendations) {
      expect(r.impact.note.length).toBeGreaterThan(10);
      expect(r.impact.method.length).toBeGreaterThan(10);
    }
  });

  it("moves the morning walk into the afternoon with a whole-number dose cut", () => {
    const walk = plan.recommendations.find((r) => r.id === "routine.morning_walk_move");
    expect(walk?.title).toBe("Move the morning walk to 2–3 pm");
    expect(Number.isInteger(walk?.impact.doseReductionPct)).toBe(true);
    expect(walk?.impact.doseReductionPct).toBe(55);
  });

  it("reports totals: a positive day dose cut, CO2 saved and who is protected", () => {
    expect(plan.totals.doseReductionPct).toBeGreaterThan(0);
    expect(plan.totals.co2SavedKgPerWeek).toBe(19.6);
    expect(plan.totals.protects).toBe("2 children, 1 elder, someone with asthma or COPD");
    expect(plan.stubbleSeason).toBe(true);
  });

  it("is deterministic for the same input", () => {
    expect(buildPlan({ forecast, profile: neha, now: EARLY, day: "today" })).toEqual(plan);
  });
});

describe("buildPlan options", () => {
  it("plans tomorrow from midnight without past hours", () => {
    const plan = buildPlan({ forecast, profile: DEFAULT_PROFILE, now: EARLY, day: "tomorrow" });
    expect(plan.date).toBe("2026-11-29");
    expect(plan.hours.every((h) => !h.isPast)).toBe(true);
  });

  it("builds an anonymous community plan with no health flags", () => {
    const plan = buildPlan({ forecast, profile: COMMUNITY_PROFILE, now: EARLY, day: "today" });
    expect(plan.totals.protects).toBe("2 children, 1 elder");
    expect(plan.sections.swaps).not.toContain("swap.car_to_metro");
  });

  it("names adults when no one needs extra care", () => {
    expect(protects({ ...DEFAULT_PROFILE, members: { adults: 1, children: 0, elderly: 0 } })).toBe("1 adult");
  });
});

describe("Severe days and late evenings", () => {
  const severe = forecastSchema.parse({
    ...forecast,
    hours: forecast.hours.map((h) => ({ ...h, pm25: 420, pm10: 600 })),
    current: { ...forecast.current, pm25: 420, pm10: 600 },
  });

  it("turns on the Severe-day protocol and ranks it first", () => {
    const plan = buildPlan({ forecast: severe, profile: neha, now: EARLY, day: "today" });
    expect(plan.severe).toBe(true);
    expect(plan.top[0]).toBe("health.severe_protocol");
    expect(plan.sections.swaps).toContain("swap.incense_off");
  });

  it("flags a Severe day from the current reading alone", () => {
    const milder = forecast.hours.map((h) => ({ ...h, pm25: (h.pm25 ?? 0) * 0.4, pm10: (h.pm10 ?? 0) * 0.4 }));
    const nowSevere = forecastSchema.parse({
      ...forecast,
      hours: milder,
      current: { ...forecast.current, pm25: 420, pm10: 600 },
    });
    expect(buildPlan({ forecast: nowSevere, profile: neha, now: EARLY, day: "today" }).severe).toBe(true);
    expect(buildPlan({ forecast: nowSevere, profile: neha, now: EARLY, day: "tomorrow" }).severe).toBe(false);
  });

  it("has no clean window left late at night", () => {
    const late = new Date("2026-11-28T16:30:00Z");
    expect(buildPlan({ forecast, profile: neha, now: late, day: "today" }).windows.cleanest).toBeNull();
  });
});
