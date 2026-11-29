import { describe, expect, it } from "vitest";
import { dayHours, isInversionHour, isStubbleSeason, localClock, planDate } from "@/lib/engine/day";
import { delhiForecast, EARLY_MORNING } from "../support/builders";

const IST = 19_800;

describe("local clock", () => {
  it("converts an instant to the place's local date and hour", () => {
    expect(localClock(new Date("2026-11-28T20:00:00Z"), IST)).toEqual({
      date: "2026-11-29",
      hour: 1,
      month: 11,
      day: 29,
    });
  });

  it("gives today's and tomorrow's local dates", () => {
    expect(planDate(EARLY_MORNING, IST, "today")).toBe("2026-11-28");
    expect(planDate(EARLY_MORNING, IST, "tomorrow")).toBe("2026-11-29");
  });
});

describe("winter flags", () => {
  it.each([
    [21, false],
    [22, true],
    [0, true],
    [8, true],
    [9, false],
  ])("hour %s inversion: %s", (hour, expected) => {
    expect(isInversionHour(hour)).toBe(expected);
  });

  it.each([
    [10, 14, false],
    [10, 15, true],
    [11, 30, true],
    [12, 1, false],
  ])("%s/%s stubble season: %s", (month, day, expected) => {
    expect(isStubbleSeason(month, day)).toBe(expected);
  });
});

describe("dayHours", () => {
  it("returns 24 hours for the date with AQI, category and past flags", () => {
    const hours = dayHours(delhiForecast, "2026-11-28", 7);
    expect(hours).toHaveLength(24);
    expect(hours[0]).toMatchObject({ hour: 0, pm25: 320, isPast: true, isInversion: true, category: "severe" });
    expect(hours[7]?.isPast).toBe(false);
  });

  it("keeps missing hours as nulls", () => {
    const hours = dayHours(delhiForecast, "2026-12-25", null);
    expect(hours.every((h) => h.pm25 === null && h.aqi === null && h.category === null)).toBe(true);
  });
});
