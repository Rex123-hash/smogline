import { describe, expect, it } from "vitest";
import {
  categoryOf,
  categoryOfPm25,
  indicativeAqi,
  isPoorOrWorse,
  PM10_BREAKPOINTS,
  PM25_BREAKPOINTS,
  subIndex,
} from "@/lib/air/naqi";

describe("subIndex (CPCB linear interpolation)", () => {
  it.each([
    [0, 0],
    [30, 50],
    [60, 100],
    [90, 200],
    [120, 300],
    [250, 400],
    [380, 500],
  ])("PM2.5 %s µg/m³ is index %s at the breakpoint", (c, index) => {
    expect(subIndex(c, PM25_BREAKPOINTS)).toBe(index);
  });

  it.each([
    [50, 50],
    [100, 100],
    [250, 200],
    [350, 300],
    [430, 400],
    [510, 500],
  ])("PM10 %s µg/m³ is index %s at the breakpoint", (c, index) => {
    expect(subIndex(c, PM10_BREAKPOINTS)).toBe(index);
  });

  it("interpolates inside a band and rounds", () => {
    expect(subIndex(15, PM25_BREAKPOINTS)).toBe(25);
    expect(subIndex(75, PM25_BREAKPOINTS)).toBe(150);
    expect(subIndex(185, PM25_BREAKPOINTS)).toBe(350);
  });

  it("clamps negatives to 0 and anything above the top band to 500", () => {
    expect(subIndex(-5, PM25_BREAKPOINTS)).toBe(0);
    expect(subIndex(999, PM25_BREAKPOINTS)).toBe(500);
  });
});

describe("indicativeAqi", () => {
  it("takes the larger sub-index of PM2.5 and PM10", () => {
    expect(indicativeAqi(60, 50)).toBe(100);
    expect(indicativeAqi(30, 250)).toBe(200);
  });

  it("works with one pollutant and returns null with none", () => {
    expect(indicativeAqi(null, 100)).toBe(100);
    expect(indicativeAqi(90, null)).toBe(200);
    expect(indicativeAqi(null, null)).toBeNull();
  });
});

describe("categories", () => {
  it.each([
    [50, "good"],
    [51, "satisfactory"],
    [100, "satisfactory"],
    [101, "moderate"],
    [200, "moderate"],
    [201, "poor"],
    [300, "poor"],
    [301, "very_poor"],
    [400, "very_poor"],
    [401, "severe"],
  ] as const)("AQI %s is %s", (aqi, category) => {
    expect(categoryOf(aqi)).toBe(category);
  });

  it("maps PM2.5 straight to a category", () => {
    expect(categoryOfPm25(25)).toBe("good");
    expect(categoryOfPm25(300)).toBe("severe");
  });

  it("knows which categories are Poor or worse", () => {
    expect(isPoorOrWorse("moderate")).toBe(false);
    expect(isPoorOrWorse("poor")).toBe(true);
    expect(isPoorOrWorse("severe")).toBe(true);
  });
});
