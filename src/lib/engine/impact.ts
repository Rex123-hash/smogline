import { BREATHING_M3_PER_H, CO2_KG_PER_KM, COMMUTE_SPEED_KMH, type Exertion } from "@/lib/engine/constants";
import type { Profile, CommuteMode } from "@/lib/profile/schema";

/** Inhaled PM2.5 dose in µg: concentration (µg/m³) × breathing rate (m³/h) × hours. */
export function inhaledDose(concentration: number, exertion: Exertion, hours: number): number {
  return Math.max(0, concentration) * BREATHING_M3_PER_H[exertion] * Math.max(0, hours);
}

/** Percentage cut from `before` to `after`, rounded to a whole number and kept within 0–100. */
export function reductionPct(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((1 - after / before) * 100)));
}

/** Kilometres travelled per week for a commute: there and back on each commuting day. */
export function weeklyCommuteKm(commute: Profile["commute"]): number {
  return commute.mode === "wfh" ? 0 : commute.distanceKm * 2 * commute.daysPerWeek;
}

/** kg CO2 per week for travelling `km` by `mode`, rounded to one decimal. */
export function co2PerWeek(mode: CommuteMode, km: number): number {
  return Math.round(CO2_KG_PER_KM[mode] * km * 10) / 10;
}

/** kg CO2 saved per week by switching the commute from one mode to another (never negative). */
export function co2Saved(commute: Profile["commute"], to: CommuteMode, sharedBy = 1): number {
  const km = weeklyCommuteKm(commute);
  const before = CO2_KG_PER_KM[commute.mode] * km;
  const after = (CO2_KG_PER_KM[to] * km) / sharedBy;
  return Math.max(0, Math.round((before - after) * 10) / 10);
}

/** One-way commute time in hours at the mode's average speed (0 when working from home). */
export function commuteHours(commute: Profile["commute"]): number {
  if (commute.mode === "wfh" || commute.distanceKm === 0) return 0;
  return commute.distanceKm / COMMUTE_SPEED_KMH[commute.mode];
}
