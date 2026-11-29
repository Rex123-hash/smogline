/**
 * Indicative Indian National AQI (CPCB method) from hourly concentrations.
 * The official index uses 24-hour averages, so the UI always labels this "indicative".
 */

export const AQI_CATEGORIES = ["good", "satisfactory", "moderate", "poor", "very_poor", "severe"] as const;
export type AqiCategory = (typeof AQI_CATEGORIES)[number];

/** [concentration low, concentration high, index low, index high] */
type Breakpoint = readonly [number, number, number, number];

/** CPCB PM2.5 breakpoints (µg/m³). The open Severe band uses 380 as its reference top, as CPCB calculators do. */
export const PM25_BREAKPOINTS: readonly Breakpoint[] = [
  [0, 30, 0, 50],
  [30, 60, 50, 100],
  [60, 90, 100, 200],
  [90, 120, 200, 300],
  [120, 250, 300, 400],
  [250, 380, 400, 500],
];

/** CPCB PM10 breakpoints (µg/m³), Severe reference top 510. */
export const PM10_BREAKPOINTS: readonly Breakpoint[] = [
  [0, 50, 0, 50],
  [50, 100, 50, 100],
  [100, 250, 100, 200],
  [250, 350, 200, 300],
  [350, 430, 300, 400],
  [430, 510, 400, 500],
];

const MAX_INDEX = 500;

/** Linear interpolation inside the matching breakpoint band; clamped to 0–500 and rounded. */
export function subIndex(concentration: number, table: readonly Breakpoint[]): number {
  const c = Math.max(0, concentration);
  const band = table.find(([, high]) => c <= high);
  if (!band) return MAX_INDEX;
  const [cLow, cHigh, iLow, iHigh] = band;
  return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (c - cLow) + iLow);
}

/** The indicative AQI: the larger of the PM2.5 and PM10 sub-indices, or null when neither is known. */
export function indicativeAqi(pm25: number | null, pm10: number | null): number | null {
  const parts = [
    pm25 === null ? null : subIndex(pm25, PM25_BREAKPOINTS),
    pm10 === null ? null : subIndex(pm10, PM10_BREAKPOINTS),
  ].filter((value): value is number => value !== null);
  return parts.length === 0 ? null : Math.max(...parts);
}

const CATEGORY_TOPS: readonly [number, AqiCategory][] = [
  [50, "good"],
  [100, "satisfactory"],
  [200, "moderate"],
  [300, "poor"],
  [400, "very_poor"],
];

/** CPCB category for an index value. */
export function categoryOf(aqi: number): AqiCategory {
  return CATEGORY_TOPS.find(([top]) => aqi <= top)?.[1] ?? "severe";
}

/** CPCB category for a PM2.5 concentration alone (used for timeline bars). */
export function categoryOfPm25(pm25: number): AqiCategory {
  return categoryOf(subIndex(pm25, PM25_BREAKPOINTS));
}

/** True when a category is Poor or worse. */
export function isPoorOrWorse(category: AqiCategory): boolean {
  return AQI_CATEGORIES.indexOf(category) >= AQI_CATEGORIES.indexOf("poor");
}
