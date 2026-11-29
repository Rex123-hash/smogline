import { z } from "zod";

/** One forecast hour at the chosen point, in the place's local time. */
export const hourPointSchema = z.object({
  /** Local ISO time without offset, e.g. `2026-11-29T14:00`. */
  time: z.string(),
  pm25: z.number().nullable(),
  pm10: z.number().nullable(),
  no2: z.number().nullable(),
});
export type HourPoint = z.infer<typeof hourPointSchema>;

/** The 48-hour forecast Smogline plans from. */
export const forecastSchema = z.object({
  hours: z.array(hourPointSchema),
  current: z.object({ time: z.string(), pm25: z.number().nullable(), pm10: z.number().nullable() }),
  utcOffsetSeconds: z.number().int(),
  timezone: z.string(),
});
export type Forecast = z.infer<typeof forecastSchema>;

/** A geocoded place. */
export const placeSchema = z.object({
  name: z.string().min(1).max(120),
  admin1: z.string().max(120).optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type Place = z.infer<typeof placeSchema>;

/** Coordinates as the API accepts them: rounded to about 1 km so a precise home location never leaves the browser. */
export const coordsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});
