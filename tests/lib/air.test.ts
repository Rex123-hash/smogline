import { describe, expect, it, vi } from "vitest";
import { placeQuerySchema, searchPlaces } from "@/lib/air/geocode";
import { fetchForecast, forecastUrl } from "@/lib/air/openMeteo";
import { AppError } from "@/lib/errors";
import { jsonResponse } from "../support/builders";

const openMeteoBody = {
  utc_offset_seconds: 19800,
  timezone: "Asia/Kolkata",
  current: { time: "2026-11-28T08:00", pm2_5: 300.4, pm10: 480 },
  hourly: {
    time: ["2026-11-28T00:00", "2026-11-28T01:00"],
    pm2_5: [320, null],
    pm10: [500, 510],
    nitrogen_dioxide: [70],
  },
};

describe("fetchForecast", () => {
  it("asks for 48 hourly values at 2-decimal coordinates in local time", () => {
    const url = new URL(forecastUrl(28.7456, 77.0712));
    expect(url.searchParams.get("latitude")).toBe("28.75");
    expect(url.searchParams.get("forecast_days")).toBe("2");
    expect(url.searchParams.get("timezone")).toBe("auto");
  });

  it("zips the parallel arrays into hour points", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(openMeteoBody));
    const forecast = await fetchForecast(28.74, 77.07, fetcher);
    expect(forecast.hours).toEqual([
      { time: "2026-11-28T00:00", pm25: 320, pm10: 500, no2: 70 },
      { time: "2026-11-28T01:00", pm25: null, pm10: 510, no2: null },
    ]);
    expect(forecast.current.pm25).toBe(300.4);
    expect(forecast.utcOffsetSeconds).toBe(19800);
  });

  it.each([
    ["an HTTP error", () => Promise.resolve(jsonResponse({}, 500))],
    ["a network error", () => Promise.reject(new Error("offline"))],
    ["an unexpected shape", () => Promise.resolve(jsonResponse({ hourly: "nope" }))],
    ["a body that is not JSON", () => Promise.resolve(new Response("<html>", { status: 200 }))],
  ])("turns %s into AppError UPSTREAM", async (_label, impl) => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(impl);
    await expect(fetchForecast(1, 1, fetcher)).rejects.toMatchObject(new AppError("UPSTREAM"));
  });
});

describe("searchPlaces", () => {
  it("validates queries: 2–80 letters, Hindi included, no symbols", () => {
    expect(placeQuerySchema.safeParse("Rohini, Delhi").success).toBe(true);
    expect(placeQuerySchema.safeParse("रोहिणी").success).toBe(true);
    expect(placeQuerySchema.safeParse("a").success).toBe(false);
    expect(placeQuerySchema.safeParse("<script>").success).toBe(false);
  });

  it("returns up to five places with rounded coordinates", async () => {
    const results = Array.from({ length: 7 }, (_, i) => ({
      name: `P${i}`,
      latitude: 28.7456,
      longitude: 77.0712,
      ...(i === 0 ? { admin1: "Delhi" } : {}),
    }));
    const places = await searchPlaces("Rohini", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ results })));
    expect(places).toHaveLength(5);
    expect(places[0]).toEqual({ name: "P0", admin1: "Delhi", lat: 28.75, lon: 77.07 });
    expect(places[1]).not.toHaveProperty("admin1");
  });

  it("returns an empty list when nothing matches and fails cleanly otherwise", async () => {
    expect(await searchPlaces("Nowhere", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({})))).toEqual([]);
    await expect(
      searchPlaces("x y", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 503))),
    ).rejects.toBeInstanceOf(AppError);
    await expect(
      searchPlaces("x y", vi.fn<typeof fetch>().mockRejectedValue(new Error("down"))),
    ).rejects.toBeInstanceOf(AppError);
    await expect(
      searchPlaces("x y", vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ results: [{ name: 1 }] }))),
    ).rejects.toBeInstanceOf(AppError);
  });
});
