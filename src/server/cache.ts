import "server-only";
import { createHash } from "node:crypto";

/** SHA-256 of any JSON-serialisable value, used as a cache key that reveals nothing. */
export const fingerprint = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("base64url");

/**
 * A small in-memory cache with a time-to-live, a size cap (least recently used goes first) and
 * single-flight: concurrent requests for the same key share one upstream call.
 */
export class TtlCache<T> {
  private readonly entries = new Map<string, { value: T; until: number }>();
  private readonly pending = new Map<string, Promise<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly capacity: number,
  ) {}

  /** Returns the cached value or computes, stores and returns it. Failures are not cached. */
  async get(key: string, compute: () => Promise<T>, now: () => number = Date.now): Promise<{ value: T; hit: boolean }> {
    const stored = this.entries.get(key);
    if (stored && stored.until > now()) {
      this.entries.delete(key);
      this.entries.set(key, stored);
      return { value: stored.value, hit: true };
    }
    const running = this.pending.get(key);
    if (running) return { value: await running, hit: true };
    const job = compute();
    this.pending.set(key, job);
    try {
      const value = await job;
      this.entries.delete(key);
      this.entries.set(key, { value, until: now() + this.ttlMs });
      this.evict();
      return { value, hit: false };
    } finally {
      this.pending.delete(key);
    }
  }

  /** Number of stored entries (for tests and health output). */
  get size(): number {
    return this.entries.size;
  }

  private evict(): void {
    while (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next();
      if (oldest.done) return;
      this.entries.delete(oldest.value);
    }
  }
}
