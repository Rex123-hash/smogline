import "server-only";
import { placeQuerySchema } from "@/lib/air/geocode";
import { categoryOf, indicativeAqi } from "@/lib/air/naqi";
import { coordsSchema } from "@/lib/air/types";
import {
  askRequestSchema,
  intakeRequestSchema,
  planRequestSchema,
  type AirNowResponse,
  type PlanResponse,
} from "@/lib/api/contracts";
import { buildPlan, planContext } from "@/lib/engine";
import { AppError } from "@/lib/errors";
import { findPlaces, getForecast, roundCoord } from "@/server/air";
import { askSmogline } from "@/server/gemini/ask";
import { profileFromText } from "@/server/gemini/intake";
import { narratePlan } from "@/server/gemini/narrate";
import { ok, readJson, requireSameOrigin } from "@/server/http";
import { LIMITS, RateLimiter } from "@/server/rateLimit";
import { envOf, handle, liveDeps, spend, type RouteDeps } from "@/server/routes/shared";

const DAY_SECONDS = 86_400;
const FORECAST_SECONDS = 900;
const ASK_BODY_LIMIT = 8_192;

/** GET /api/geocode?q= — up to five Indian places, cached for a day. */
export function geocodeHandler(deps: RouteDeps = liveDeps, limiter = new RateLimiter(LIMITS.geocode)) {
  return (request: Request) =>
    handle("geocode", async () => {
      spend(limiter, request);
      const q = placeQuerySchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
      if (!q.success) throw new AppError("BAD_INPUT");
      return ok(await findPlaces(envOf(deps), q.data, deps.fetcher), DAY_SECONDS);
    });
}

/** GET /api/air?lat=&lon= — the indicative AQI right now, for the start screen preview. */
export function airHandler(deps: RouteDeps = liveDeps, limiter = new RateLimiter(LIMITS.air)) {
  return (request: Request) =>
    handle("air", async () => {
      spend(limiter, request);
      const params = new URL(request.url).searchParams;
      const coords = coordsSchema.safeParse({ lat: params.get("lat"), lon: params.get("lon") });
      if (!coords.success) throw new AppError("BAD_INPUT");
      const forecast = await getForecast(envOf(deps), coords.data.lat, coords.data.lon, {
        fetcher: deps.fetcher,
        now: deps.now?.(),
      });
      const { pm25, pm10, time } = forecast.current;
      const aqi = indicativeAqi(pm25, pm10);
      const body: AirNowResponse = {
        aqi,
        category: aqi === null ? null : categoryOf(aqi),
        pm25: pm25 === null ? null : Math.round(pm25),
        pm10: pm10 === null ? null : Math.round(pm10),
        time,
      };
      return ok(body, FORECAST_SECONDS);
    });
}

/** POST /api/plan — the engine's plan for a place, day and household, in Gemini's words when available. */
export function planHandler(deps: RouteDeps = liveDeps, limiter = new RateLimiter(LIMITS.plan)) {
  return (request: Request) =>
    handle("plan", async () => {
      const env = envOf(deps);
      requireSameOrigin(request, env.allowedOrigins);
      spend(limiter, request);
      const input = planRequestSchema.safeParse(await readJson(request));
      if (!input.success) throw new AppError("BAD_INPUT");
      const { lat, lon, placeName, day, profile } = input.data;
      const now = deps.now?.() ?? new Date();
      const forecast = await getForecast(env, lat, lon, { fetcher: deps.fetcher, now });
      const plan = buildPlan({ forecast, profile, now, day });
      const { narrative, source } = await narratePlan(plan, placeName, profile, {
        ai: env.ai,
        port: deps.portFor(env.ai),
      });
      const body: PlanResponse = {
        place: { name: placeName, lat: roundCoord(lat), lon: roundCoord(lon) },
        generatedAt: now.toISOString(),
        plan,
        narrative,
        source,
      };
      return ok(body);
    });
}

/** POST /api/ask — a follow-up question, answered by Gemini with the engine's tools. */
export function askHandler(deps: RouteDeps = liveDeps, limiter = new RateLimiter(LIMITS.ask)) {
  return (request: Request) =>
    handle("ask", async () => {
      const env = envOf(deps);
      requireSameOrigin(request, env.allowedOrigins);
      spend(limiter, request);
      const input = askRequestSchema.safeParse(await readJson(request, ASK_BODY_LIMIT));
      if (!input.success) throw new AppError("BAD_INPUT");
      if (!env.ai.enabled) throw new AppError("AI_UNAVAILABLE");
      const { lat, lon, day, profile } = input.data.context;
      const now = deps.now?.() ?? new Date();
      const forecast = await getForecast(env, lat, lon, { fetcher: deps.fetcher, now });
      const ctx = planContext({ forecast, profile, now, day });
      return ok(await askSmogline(input.data, ctx, { ai: env.ai, port: deps.portFor(env.ai) }));
    });
}

/** POST /api/intake — pre-fills the household form from one sentence. */
export function intakeHandler(deps: RouteDeps = liveDeps, limiter = new RateLimiter(LIMITS.intake)) {
  return (request: Request) =>
    handle("intake", async () => {
      const env = envOf(deps);
      requireSameOrigin(request, env.allowedOrigins);
      spend(limiter, request);
      const input = intakeRequestSchema.safeParse(await readJson(request));
      if (!input.success) throw new AppError("BAD_INPUT");
      if (!env.ai.enabled) throw new AppError("AI_UNAVAILABLE");
      return ok(await profileFromText(input.data, { ai: env.ai, port: deps.portFor(env.ai) }));
    });
}
