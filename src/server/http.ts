import "server-only";
import { AppError } from "@/lib/errors";
import { log } from "@/server/log";

const NO_STORE = { "Cache-Control": "no-store" };

/** The one place errors become responses: fixed messages, the right status, Retry-After on 429. */
export function toHttpError(error: unknown, route: string): Response {
  const appError = error instanceof AppError ? error : null;
  if (!appError) log("unexpected_error", { route, name: error instanceof Error ? error.name : "unknown" });
  const safe = appError ?? new AppError("UPSTREAM");
  const headers: Record<string, string> = { ...NO_STORE };
  if (safe.retryAfterSeconds !== undefined) headers["Retry-After"] = String(safe.retryAfterSeconds);
  return Response.json({ error: { code: safe.code, message: safe.message } }, { status: safe.status, headers });
}

/** A JSON success response. `maxAge` (seconds) lets browsers and CDNs reuse public, non-personal answers. */
export function ok(data: unknown, maxAge = 0): Response {
  const cache = maxAge > 0 ? { "Cache-Control": `public, max-age=${maxAge}` } : NO_STORE;
  return Response.json(data, { headers: cache });
}

/**
 * Same-origin rule for POST routes: the browser's `Origin` must name the host the request was sent
 * to, or an origin configured in ALLOWED_ORIGINS. Requests without an Origin are refused.
 */
export function requireSameOrigin(request: Request, allowed: readonly string[]): void {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin)) throw new AppError("FORBIDDEN_ORIGIN");
  if (allowed.includes(origin)) return;
  const host = new URL(origin).host;
  if (host !== request.headers.get("x-forwarded-host") && host !== request.headers.get("host")) {
    throw new AppError("FORBIDDEN_ORIGIN");
  }
}

/** Default body limit for POST routes: 4 KB. */
export const BODY_LIMIT_BYTES = 4_096;

/** Reads a JSON body of at most `limit` bytes, by the declared length and by what actually arrived. */
export async function readJson(request: Request, limit: number = BODY_LIMIT_BYTES): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw new AppError("TOO_LARGE");
  const raw = await request.text();
  if (Buffer.byteLength(raw) > limit) throw new AppError("TOO_LARGE");
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new AppError("BAD_INPUT");
  }
}

/**
 * Caller address for rate limiting. Cloud Run's front end appends the real client address as the
 * LAST entry of `x-forwarded-for`; anything before it was sent by the client and can be forged,
 * so only the last entry is trusted.
 */
export function callerOf(request: Request): string {
  const last = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return last !== undefined && last.length > 0 ? last : "unknown";
}

/** 405 for any method a route does not serve. */
export function methodNotAllowed(allow: string): Response {
  return Response.json(
    { error: { code: "METHOD_NOT_ALLOWED", message: new AppError("METHOD_NOT_ALLOWED").message } },
    { status: 405, headers: { ...NO_STORE, Allow: allow } },
  );
}
