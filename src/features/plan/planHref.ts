import type { Place } from "@/lib/air/types";
import type { PlanDayChoice } from "@/lib/engine/types";

/**
 * The plan URL for a place and day. It carries only the place and the day, never the household,
 * so it is safe to share; `community` asks for the anonymous society plan.
 */
export function planHref(place: Place, day: PlanDayChoice, community = false): string {
  const params = new URLSearchParams({
    lat: place.lat.toFixed(2),
    lon: place.lon.toFixed(2),
    name: place.name,
    day,
  });
  if (community) params.set("view", "community");
  return `/plan?${params.toString()}`;
}
