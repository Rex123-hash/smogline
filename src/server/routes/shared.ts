import "server-only";
import { AppError } from "@/lib/errors";
import { EnvError, parseServerEnv, type EnvSource, type ServerEnv } from "@/server/env";
import { vertexPort, type GeminiPort } from "@/server/gemini/client";
import { fixturePort } from "@/server/gemini/fixture";
import { callerOf, toHttpError } from "@/server/http";
import { log } from "@/server/log";
import type { RateLimiter } from "@/server/rateLimit";

/** Everything a route needs from the outside world, injectable so tests never touch the network or Gemini. */
export interface RouteDeps {
  env: EnvSource;
  fetcher?: typeof fetch;
  now?: () => Date;
  portFor: (ai: ServerEnv["ai"]) => GeminiPort;
}

/** Production wiring: real environment, real fetch, Vertex AI (or the scripted port in fixture mode). */
export const liveDeps: RouteDeps = {
  env: process.env,
  portFor: (ai) => (ai.provider === "fixture" ? fixturePort : vertexPort(ai)),
};

/** Reads the environment; a misconfigured server answers 503 instead of leaking which variable is wrong. */
export function envOf(deps: RouteDeps): ServerEnv {
  try {
    return parseServerEnv(deps.env);
  } catch (error) {
    if (error instanceof EnvError) throw new AppError("AI_UNAVAILABLE");
    throw error;
  }
}

/** Spends one request from the caller's budget or throws a 429 with Retry-After. */
export function spend(limiter: RateLimiter, request: Request): void {
  const wait = limiter.check(callerOf(request));
  if (wait !== null) throw new AppError("RATE_LIMITED", wait);
}

/**
 * Wraps a route body: times it, logs only the route, status and duration, and turns any error into
 * a safe JSON response.
 */
export async function handle(route: string, run: () => Promise<Response>): Promise<Response> {
  const started = Date.now();
  let response: Response;
  try {
    response = await run();
  } catch (error) {
    response = toHttpError(error, route);
  }
  log("request", { route, status: response.status, ms: Date.now() - started });
  return response;
}
