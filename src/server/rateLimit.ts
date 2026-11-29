import "server-only";

export interface Limit {
  max: number;
  windowMs: number;
}

/** Limits per route, from the PRD's API contract. */
export const LIMITS = {
  geocode: { max: 30, windowMs: 60_000 },
  air: { max: 30, windowMs: 60_000 },
  plan: { max: 10, windowMs: 10 * 60_000 },
  ask: { max: 20, windowMs: 10 * 60_000 },
  intake: { max: 10, windowMs: 10 * 60_000 },
} as const satisfies Record<string, Limit>;

const MAX_TRACKED_CALLERS = 5_000;

/**
 * Sliding-window rate limiter keyed by caller IP. It lives in memory, so the limit is per Cloud
 * Run instance; a multi-instance deployment would move this to Redis (for example Upstash).
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly limit: Limit) {}

  /** Records the call if allowed and returns null; otherwise returns the seconds to wait. */
  check(caller: string, now: number = Date.now()): number | null {
    const since = now - this.limit.windowMs;
    const recent = (this.hits.get(caller) ?? []).filter((t) => t > since);
    if (recent.length >= this.limit.max) {
      const oldest = recent[0] ?? now;
      return Math.max(1, Math.ceil((oldest + this.limit.windowMs - now) / 1000));
    }
    recent.push(now);
    this.hits.delete(caller);
    this.hits.set(caller, recent);
    if (this.hits.size > MAX_TRACKED_CALLERS) {
      const first = this.hits.keys().next();
      if (!first.done) this.hits.delete(first.value);
    }
    return null;
  }
}
