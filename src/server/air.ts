import "server-only";
import { searchPlaces } from "@/lib/air/geocode";
import { fetchForecast } from "@/lib/air/openMeteo";
import { forecastSchema, type Forecast, type Place } from "@/lib/air/types";
import { TtlCache } from "@/server/cache";
import type { ServerEnv } from "@/server/env";
import fixture from "@/server/fixtures/delhi-nov.json";

const FORECAST_TTL_MS = 15 * 60_000;
const PLACES_TTL_MS = 24 * 60 * 60_000;
const CACHE_CAPACITY = 200;

const forecasts = new TtlCache<Forecast>(FORECAST_TTL_MS, CACHE_CAPACITY);
const places = new TtlCache<Place[]>(PLACES_TTL_MS, CACHE_CAPACITY);

/** Rounds coordinates to 2 decimals (about 1 km): the cache key, and all the precision the forecast needs. */
export const roundCoord = (value: number): number => Math.round(value * 100) / 100;

/**
 * The recorded Delhi November forecast, re-dated so its first day is "today" at the place. Used by
 * end-to-end tests and offline demos so they never depend on the live service.
 */
export function fixtureForecast(now: Date): Forecast {
  const recorded = forecastSchema.parse(fixture);
  const local = new Date(now.getTime() + recorded.utcOffsetSeconds * 1000);
  const firstDay = recorded.hours[0]?.time.slice(0, 10) ?? "";
  const shiftDays = Math.round((Date.parse(local.toISOString().slice(0, 10)) - Date.parse(firstDay)) / 86_400_000);
  const shift = (time: string) => {
    const moved = new Date(Date.parse(`${time}:00Z`) + shiftDays * 86_400_000);
    return moved.toISOString().slice(0, 16);
  };
  return {
    ...recorded,
    hours: recorded.hours.map((h) => ({ ...h, time: shift(h.time) })),
    current: { ...recorded.current, time: shift(recorded.current.time) },
  };
}

export interface AirDeps {
  fetcher?: typeof fetch;
  now?: Date;
}

/** The 48-hour forecast for a point, cached for 15 minutes per ~1 km cell. */
export async function getForecast(env: ServerEnv, lat: number, lon: number, deps: AirDeps = {}): Promise<Forecast> {
  if (env.dataMode === "fixture") return fixtureForecast(deps.now ?? new Date());
  const [rLat, rLon] = [roundCoord(lat), roundCoord(lon)];
  const { value } = await forecasts.get(`${rLat},${rLon}`, () => fetchForecast(rLat, rLon, deps.fetcher));
  return value;
}

const FIXTURE_PLACES: Place[] = [
  { name: "Rohini", admin1: "Delhi", lat: 28.74, lon: 77.07 },
  { name: "Rohtak", admin1: "Haryana", lat: 28.89, lon: 76.61 },
];

/** Place search, cached for 24 hours per normalised query. */
export async function findPlaces(env: ServerEnv, query: string, fetcher?: typeof fetch): Promise<Place[]> {
  const key = query.trim().toLowerCase();
  if (env.dataMode === "fixture") return FIXTURE_PLACES.filter((p) => p.name.toLowerCase().startsWith(key.slice(0, 2)));
  const { value } = await places.get(key, () => searchPlaces(query, fetcher));
  return value;
}
