import { categoryOf, indicativeAqi } from "@/lib/air/naqi";
import { forecastSchema, type Forecast } from "@/lib/air/types";
import { isInversionHour } from "@/lib/engine/day";
import type { EngineContext, TimelineHour } from "@/lib/engine/types";
import { findWindows } from "@/lib/engine/windows";
import { DEFAULT_PROFILE, type Profile } from "@/lib/profile/schema";
import fixture from "@/server/fixtures/delhi-nov.json";

/** The recorded Delhi November forecast (28–29 Nov 2026, IST). */
export const delhiForecast: Forecast = forecastSchema.parse(fixture);

/** 28 Nov 2026, 06:30 IST. */
export const EARLY_MORNING = new Date("2026-11-28T01:00:00Z");

/** 24 timeline hours from a list of PM2.5 values (null for a missing hour). */
export function hoursFrom(values: readonly (number | null)[], pastBefore = 0): TimelineHour[] {
  return values.map((pm25, hour) => {
    const aqi = indicativeAqi(pm25, null);
    return {
      hour,
      pm25,
      pm10: null,
      aqi,
      category: aqi === null ? null : categoryOf(aqi),
      isPast: hour < pastBefore,
      isInversion: isInversionHour(hour),
    };
  });
}

/** A whole day at one PM2.5 value. */
export const flatDay = (pm25: number) => hoursFrom(Array.from({ length: 24 }, () => pm25));

/** Delhi-like day: dirty mornings and nights, clean early afternoon. */
export const delhiDay = () =>
  hoursFrom([
    320, 330, 335, 340, 345, 350, 355, 348, 330, 300, 262, 221, 190, 171, 160, 166, 182, 212, 251, 289, 309, 318, 324,
    329,
  ]);

/** An engine context for rule tests. */
export function contextFor(
  hours: TimelineHour[],
  profile: Partial<Profile> = {},
  options: { fromHour?: number; severe?: boolean } = {},
): EngineContext {
  const fromHour = options.fromHour ?? 0;
  return {
    profile: { ...DEFAULT_PROFILE, ...profile },
    hours,
    windows: findWindows(hours, fromHour),
    fromHour,
    severe: options.severe ?? false,
  };
}

/** A minimal Response for injected fetchers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
