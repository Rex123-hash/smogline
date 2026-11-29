import type { Place } from "@/lib/air/types";

/** Why "Use my location" did not work, so the message can say what to do about it. */
export type GeoProblem = "denied" | "unavailable" | "timeout" | "unsupported";

/** GeolocationPositionError codes: 1 permission denied, 2 position unavailable, 3 timeout. */
export function geoProblem(code: number): GeoProblem {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}

/** Coordinates rounded to 2 decimals (about 1 km): all the precision the forecast needs, and no more. */
export function roundedPlace(name: string, latitude: number, longitude: number): Place {
  return { name, lat: Math.round(latitude * 100) / 100, lon: Math.round(longitude * 100) / 100 };
}

/** Options for the one-off location request: coarse position, cached for 10 minutes, 15 s to answer. */
export const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: false, maximumAge: 600_000, timeout: 15_000 };
