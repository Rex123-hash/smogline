import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { Place } from "@/lib/air/types";

export const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const TIMEOUT_MS = 5_000;
export const MAX_PLACES = 5;

/** A place search: 2–80 letters, spaces, commas, dots, apostrophes or hyphens (Hindi letters included). */
export const placeQuerySchema = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{M}\s,.'-]{2,80}$/u);

const geocodeSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
});

/** Searches Indian places by name. Returns at most five matches; an empty list when nothing matches. */
export async function searchPlaces(query: string, fetcher: typeof fetch = fetch): Promise<Place[]> {
  const params = new URLSearchParams({
    name: query,
    count: String(MAX_PLACES),
    language: "en",
    format: "json",
    countryCode: "IN",
  });
  let response: Response;
  try {
    response = await fetcher(`${GEOCODE_URL}?${params.toString()}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new AppError("UPSTREAM");
  }
  if (!response.ok) throw new AppError("UPSTREAM");
  const parsed = geocodeSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new AppError("UPSTREAM");
  return (parsed.data.results ?? []).slice(0, MAX_PLACES).map((r) => ({
    name: r.name,
    ...(r.admin1 ? { admin1: r.admin1 } : {}),
    lat: Math.round(r.latitude * 100) / 100,
    lon: Math.round(r.longitude * 100) / 100,
  }));
}
