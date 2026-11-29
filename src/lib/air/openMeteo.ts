import { z } from "zod";
import { AppError } from "@/lib/errors";
import { type Forecast, type HourPoint } from "@/lib/air/types";

export const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const TIMEOUT_MS = 6_000;
/** Next.js data cache lifetime for forecast responses (seconds), matching the server cache. */
const REVALIDATE_SECONDS = 900;

const series = z.array(z.number().nullable());

/** The subset of the Open-Meteo response Smogline reads. Anything else is ignored. */
const openMeteoSchema = z.object({
  utc_offset_seconds: z.number().int(),
  timezone: z.string(),
  current: z.object({ time: z.string(), pm2_5: z.number().nullable(), pm10: z.number().nullable() }),
  hourly: z.object({ time: z.array(z.string()), pm2_5: series, pm10: series, nitrogen_dioxide: series }),
});

/** Builds the forecast URL for a point: current PM plus 48 hourly values in local time. */
export function forecastUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    hourly: "pm2_5,pm10,nitrogen_dioxide",
    current: "pm2_5,pm10",
    forecast_days: "2",
    timezone: "auto",
  });
  return `${AIR_QUALITY_URL}?${params.toString()}`;
}

/** Zips Open-Meteo's parallel arrays into hour points. Values missing from a series become null. */
export function toHourPoints(hourly: z.infer<typeof openMeteoSchema>["hourly"]): HourPoint[] {
  return hourly.time.map((time, i) => ({
    time,
    pm25: hourly.pm2_5[i] ?? null,
    pm10: hourly.pm10[i] ?? null,
    no2: hourly.nitrogen_dioxide[i] ?? null,
  }));
}

/**
 * Fetches and validates the 48-hour forecast for a point. Any network, status or shape problem
 * becomes `AppError("UPSTREAM")`, which the API turns into a friendly 502.
 */
export async function fetchForecast(lat: number, lon: number, fetcher: typeof fetch = fetch): Promise<Forecast> {
  let response: Response;
  try {
    response = await fetcher(forecastUrl(lat, lon), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });
  } catch {
    throw new AppError("UPSTREAM");
  }
  if (!response.ok) throw new AppError("UPSTREAM");
  const parsed = openMeteoSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new AppError("UPSTREAM");
  const data = parsed.data;
  return {
    hours: toHourPoints(data.hourly),
    current: { time: data.current.time, pm25: data.current.pm2_5, pm10: data.current.pm10 },
    utcOffsetSeconds: data.utc_offset_seconds,
    timezone: data.timezone,
  };
}
