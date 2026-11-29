import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { fingerprint, TtlCache } from "@/server/cache";
import { EnvError, parseServerEnv } from "@/server/env";
import { callerOf, methodNotAllowed, ok, readJson, requireSameOrigin, toHttpError } from "@/server/http";
import { RateLimiter } from "@/server/rateLimit";

describe("RateLimiter (sliding window)", () => {
  it("allows up to the limit, blocks with seconds to wait, then resets", () => {
    const limiter = new RateLimiter({ max: 2, windowMs: 60_000 });
    expect(limiter.check("ip", 0)).toBeNull();
    expect(limiter.check("ip", 1_000)).toBeNull();
    expect(limiter.check("ip", 2_000)).toBe(58);
    expect(limiter.check("other", 2_000)).toBeNull();
    expect(limiter.check("ip", 60_001)).toBeNull();
  });

  it("forgets the oldest callers past its memory cap", () => {
    const limiter = new RateLimiter({ max: 1, windowMs: 60_000 });
    for (let i = 0; i <= 5_000; i += 1) limiter.check(`ip-${i}`, 0);
    expect(limiter.check("ip-0", 1)).toBeNull();
  });
});

describe("TtlCache", () => {
  it("serves hits within the TTL, recomputes after it, and evicts the least recently used", async () => {
    let clock = 0;
    const now = () => clock;
    const cache = new TtlCache<number>(1_000, 2);
    const compute = vi.fn().mockResolvedValue(1);
    expect(await cache.get("a", compute, now)).toEqual({ value: 1, hit: false });
    expect(await cache.get("a", compute, now)).toEqual({ value: 1, hit: true });
    clock = 2_000;
    expect((await cache.get("a", compute, now)).hit).toBe(false);
    await cache.get("b", compute, now);
    await cache.get("c", compute, now);
    expect(cache.size).toBe(2);
  });

  it("shares one in-flight call between identical requests and does not cache failures", async () => {
    const cache = new TtlCache<number>(1_000, 10);
    let resolve: (n: number) => void = () => undefined;
    const compute = vi.fn(() => new Promise<number>((r) => (resolve = r)));
    const first = cache.get("k", compute);
    const second = cache.get("k", compute);
    resolve(7);
    expect(await Promise.all([first, second])).toEqual([
      { value: 7, hit: false },
      { value: 7, hit: true },
    ]);
    expect(compute).toHaveBeenCalledTimes(1);
    await expect(cache.get("bad", () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    expect(await cache.get("bad", () => Promise.resolve(2))).toEqual({ value: 2, hit: false });
  });

  it("fingerprints are stable SHA-256 strings", () => {
    expect(fingerprint({ a: 1 })).toBe(fingerprint({ a: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  });
});

describe("environment", () => {
  it("defaults to live data with AI off", () => {
    const env = parseServerEnv({});
    expect(env).toMatchObject({
      production: false,
      dataMode: "live",
      ai: { enabled: false, provider: "vertex", model: "gemini-3.5-flash-lite", location: "global" },
    });
  });

  it("requires a project when Vertex AI is on, and keeps fixture AI to fixture data", () => {
    expect(() => parseServerEnv({ AI_ENABLED: "true" })).toThrow(EnvError);
    expect(() => parseServerEnv({ AI_PROVIDER: "fixture" })).toThrow(/AI_PROVIDER/);
    expect(parseServerEnv({ AI_PROVIDER: "fixture", DATA_MODE: "fixture" }).ai.provider).toBe("fixture");
  });

  it("keeps only valid origins from ALLOWED_ORIGINS", () => {
    expect(
      parseServerEnv({ ALLOWED_ORIGINS: "https://a.example, not a url, https://b.example/path" }).allowedOrigins,
    ).toEqual(["https://a.example"]);
  });
});

describe("http helpers", () => {
  const post = (headers: Record<string, string>, body = "{}") =>
    new Request("http://localhost/api/plan", { method: "POST", headers, body });

  it("accepts same-origin and configured origins, refuses the rest", () => {
    expect(() => requireSameOrigin(post({ origin: "http://localhost", host: "localhost" }), [])).not.toThrow();
    expect(() =>
      requireSameOrigin(post({ origin: "https://app.example", "x-forwarded-host": "app.example" }), []),
    ).not.toThrow();
    expect(() =>
      requireSameOrigin(post({ origin: "https://friend.example" }), ["https://friend.example"]),
    ).not.toThrow();
    expect(() => requireSameOrigin(post({ origin: "https://evil.example", host: "localhost" }), [])).toThrow(AppError);
    expect(() => requireSameOrigin(post({}), [])).toThrow(AppError);
  });

  it("reads JSON within the byte limit", async () => {
    expect(await readJson(post({}, '{"a":1}'))).toEqual({ a: 1 });
    await expect(readJson(post({ "content-length": "99999" }, "{}"))).rejects.toMatchObject({ code: "TOO_LARGE" });
    await expect(readJson(post({}, JSON.stringify({ a: "x".repeat(5_000) })))).rejects.toMatchObject({
      code: "TOO_LARGE",
    });
    await expect(readJson(post({}, "not json"))).rejects.toMatchObject({ code: "BAD_INPUT" });
  });

  it("trusts only the last x-forwarded-for entry, which Cloud Run appends (a forged first entry is ignored)", () => {
    expect(callerOf(post({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(callerOf(post({ "x-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");
    expect(callerOf(post({ "x-forwarded-for": " " }))).toBe("unknown");
    expect(callerOf(post({}))).toBe("unknown");
  });

  it("turns errors into safe JSON with Retry-After on 429", async () => {
    const limited = toHttpError(new AppError("RATE_LIMITED", 12), "plan");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("12");
    const unknown = toHttpError(new Error("secret stack"), "plan");
    expect(unknown.status).toBe(502);
    expect(JSON.stringify(await unknown.json())).not.toContain("secret");
  });

  it("sets caching headers and 405s", () => {
    expect(ok({}, 900).headers.get("Cache-Control")).toBe("public, max-age=900");
    expect(ok({}).headers.get("Cache-Control")).toBe("no-store");
    const r = methodNotAllowed("GET");
    expect(r.status).toBe(405);
    expect(r.headers.get("Allow")).toBe("GET");
  });
});
