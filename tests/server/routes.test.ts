import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PROFILE } from "@/lib/profile/schema";
import { fixtureForecast, findPlaces, getForecast, roundCoord } from "@/server/air";
import { parseServerEnv } from "@/server/env";
import { fixturePort } from "@/server/gemini/fixture";
import { RateLimiter } from "@/server/rateLimit";
import { airHandler, askHandler, geocodeHandler, intakeHandler, planHandler } from "@/server/routes/handlers";
import { envOf, liveDeps, type RouteDeps } from "@/server/routes/shared";
import { delhiForecast, EARLY_MORNING, jsonResponse } from "../support/builders";

const ORIGIN = "http://localhost";
const fixtureDeps = (env: Record<string, string> = {}): RouteDeps => ({
  env: { DATA_MODE: "fixture", AI_ENABLED: "true", AI_PROVIDER: "fixture", ...env },
  now: () => EARLY_MORNING,
  portFor: () => fixturePort,
});
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, host: "localhost", "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const planBody = { lat: 28.74, lon: 77.07, placeName: "Rohini", day: "today", profile: DEFAULT_PROFILE };

describe("POST /api/plan", () => {
  it("returns the engine plan with Gemini's words", async () => {
    const res = await planHandler(fixtureDeps())(post("/api/plan", planBody));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { source: string; plan: { hours: unknown[] }; place: { name: string } };
    expect(body.source).toBe("gemini");
    expect(body.plan.hours).toHaveLength(24);
    expect(body.place.name).toBe("Rohini");
  });

  it("rejects bad input (400), unknown keys (400), big bodies (413) and other origins (403)", async () => {
    const handler = planHandler(fixtureDeps());
    expect((await handler(post("/api/plan", { ...planBody, lat: 200 }))).status).toBe(400);
    expect((await handler(post("/api/plan", { ...planBody, extra: true }))).status).toBe(400);
    expect((await handler(post("/api/plan", { ...planBody, placeName: "x".repeat(5_000) }))).status).toBe(413);
    expect((await handler(post("/api/plan", planBody, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("rate-limits with 429 and Retry-After", async () => {
    const handler = planHandler(fixtureDeps(), new RateLimiter({ max: 1, windowMs: 60_000 }));
    await handler(post("/api/plan", planBody));
    const limited = await handler(post("/api/plan", planBody));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("answers 502 with a friendly message when Open-Meteo fails", async () => {
    const deps: RouteDeps = {
      env: { AI_ENABLED: "false" },
      fetcher: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 500)),
      portFor: () => fixturePort,
    };
    const res = await planHandler(deps)(post("/api/plan", { ...planBody, lat: 11.11 }));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: { code: "UPSTREAM", message: "The air-quality service did not answer. Please try again in a minute." },
    });
  });

  it("uses the rules engine's words when Gemini times out", async () => {
    const deps = {
      ...fixtureDeps(),
      portFor: () => () => Promise.reject(Object.assign(new Error("slow"), { name: "TimeoutError" })),
    };
    const body = (await (
      await planHandler(deps)(post("/api/plan", { ...planBody, placeName: "Pitampura" }))
    ).json()) as { source: string };
    expect(body.source).toBe("fallback");
  });
});

describe("POST /api/ask and /api/intake", () => {
  const askBody = {
    question: "When should we walk?",
    history: [],
    context: { lat: 28.74, lon: 77.07, placeName: "Rohini", day: "today", profile: DEFAULT_PROFILE },
  };

  it("answers with the tools it used", async () => {
    const body = (await (await askHandler(fixtureDeps())(post("/api/ask", askBody))).json()) as {
      checked: string[];
      answer: string;
    };
    expect(body.checked).toEqual(["Found the cleanest 1-hour window"]);
    expect(body.answer.length).toBeGreaterThan(10);
  });

  it("refuses invalid questions and answers 503 when AI is off", async () => {
    expect((await askHandler(fixtureDeps())(post("/api/ask", { ...askBody, question: "x" }))).status).toBe(400);
    const off = fixtureDeps({ AI_ENABLED: "false" });
    expect((await askHandler(off)(post("/api/ask", askBody))).status).toBe(503);
    expect((await intakeHandler(off)(post("/api/intake", { text: "We are four", language: "en" }))).status).toBe(503);
  });

  it("fills a profile from one sentence", async () => {
    const res = await intakeHandler(fixtureDeps())(
      post("/api/intake", { text: "We are four, grandpa has asthma", language: "en" }),
    );
    expect(res.status).toBe(200);
    expect((await intakeHandler(fixtureDeps())(post("/api/intake", { text: "hi" }))).status).toBe(400);
  });
});

describe("GET /api/geocode and /api/air", () => {
  it("searches places and validates the query", async () => {
    const res = await geocodeHandler(fixtureDeps())(new Request(`${ORIGIN}/api/geocode?q=Rohini`));
    expect(await res.json()).toEqual([{ name: "Rohini", admin1: "Delhi", lat: 28.74, lon: 77.07 }]);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect((await geocodeHandler(fixtureDeps())(new Request(`${ORIGIN}/api/geocode?q=<x>`))).status).toBe(400);
  });

  it("returns the indicative AQI now", async () => {
    const res = await airHandler(fixtureDeps())(new Request(`${ORIGIN}/api/air?lat=28.74&lon=77.07`));
    expect(await res.json()).toMatchObject({ aqi: 500, category: "severe", pm25: 330 });
    expect((await airHandler(fixtureDeps())(new Request(`${ORIGIN}/api/air?lat=abc`))).status).toBe(400);
  });
});

describe("air data service", () => {
  it("re-dates the recorded forecast to today and rounds coordinates", () => {
    const shifted = fixtureForecast(new Date("2026-12-05T06:00:00Z"));
    expect(shifted.hours[0]?.time).toBe("2026-12-05T00:00");
    expect(shifted.hours).toHaveLength(delhiForecast.hours.length);
    expect(roundCoord(28.7456)).toBe(28.75);
  });

  it("caches live forecasts per ~1 km cell and searches live places", async () => {
    const env = parseServerEnv({});
    const fetcher = vi.fn<typeof fetch>().mockImplementation(() =>
      Promise.resolve(
        jsonResponse({
          utc_offset_seconds: 0,
          timezone: "UTC",
          current: { time: "t", pm2_5: 1, pm10: 1 },
          hourly: { time: [], pm2_5: [], pm10: [], nitrogen_dioxide: [] },
        }),
      ),
    );
    await getForecast(env, 12.3412, 45.6712, { fetcher });
    await getForecast(env, 12.3449, 45.6749, { fetcher });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const places = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ results: [{ name: "Agra", latitude: 27.18, longitude: 78.02 }] }));
    expect(await findPlaces(env, "Agra", places)).toEqual([{ name: "Agra", lat: 27.18, lon: 78.02 }]);
  });

  it("answers 503 for a misconfigured server without naming the variable", () => {
    expect(() => envOf({ ...liveDeps, env: { AI_ENABLED: "true" } })).toThrow(
      expect.objectContaining({ code: "AI_UNAVAILABLE" }),
    );
  });
});
