import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiCallError, getJson, postJson } from "@/lib/api/client";
import { AppError } from "@/lib/errors";
import { hourLabel, oneDecimal, rangeLabel, whole } from "@/lib/format";
import { categoryKey, translator } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { hi } from "@/lib/i18n/hi";
import { DEFAULT_PROFILE, hasSensitiveMember, profileSchema } from "@/lib/profile/schema";
import { jsonResponse } from "../support/builders";

describe("format", () => {
  it.each([
    [0, "12 am"],
    [7, "7 am"],
    [12, "12 pm"],
    [14, "2 pm"],
    [24, "12 am"],
  ])("hour %s is %s", (hour, label) => {
    expect(hourLabel(hour)).toBe(label);
  });

  it("joins ranges compactly", () => {
    expect(rangeLabel(13, 15)).toBe("1–3 pm");
    expect(rangeLabel(11, 13)).toBe("11 am–1 pm");
    expect(whole(4.6)).toBe(5);
    expect(oneDecimal(19.64)).toBe(19.6);
  });
});

describe("i18n", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    const t = translator("en");
    expect(t("stepOf", { n: 2 })).toBe("Step 2 of 3");
    expect(t("rightNow", { place: "Rohini" })).toContain("{category}");
    expect(translator("hi")("today")).toBe("आज");
  });

  it("has every key in Hindi and maps categories", () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    expect(categoryKey("very_poor")).toBe("cat_very_poor");
    expect(categoryKey(null)).toBe("cat_unknown");
  });
});

describe("profile schema", () => {
  it("accepts the defaults and rejects unknown keys, bad ranges and duplicate habits", () => {
    expect(profileSchema.safeParse(DEFAULT_PROFILE).success).toBe(true);
    expect(profileSchema.safeParse({ ...DEFAULT_PROFILE, name: "Neha" }).success).toBe(false);
    expect(
      profileSchema.safeParse({ ...DEFAULT_PROFILE, members: { adults: 0, children: 0, elderly: 0 } }).success,
    ).toBe(false);
    expect(profileSchema.safeParse({ ...DEFAULT_PROFILE, outdoorHabits: ["school_walk", "school_walk"] }).success).toBe(
      false,
    );
  });

  it("knows when someone needs extra care", () => {
    const base = { ...DEFAULT_PROFILE, members: { adults: 2, children: 0, elderly: 0 } };
    expect(hasSensitiveMember(base)).toBe(false);
    expect(hasSensitiveMember({ ...base, sensitive: { ...base.sensitive, pregnancy: true } })).toBe(true);
  });
});

describe("errors and the browser API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("AppError carries a fixed status and message", () => {
    const error = new AppError("RATE_LIMITED", 30);
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBe(30);
  });

  it("getJson and postJson return data or throw the server's safe message", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse([1]))
      .mockResolvedValueOnce(jsonResponse({ error: { message: "Too many" } }, 429))
      .mockResolvedValueOnce(new Response("oops", { status: 500 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await getJson<number[]>("/api/x")).toEqual([1]);
    await expect(postJson("/api/y", { a: 1 })).rejects.toEqual(new ApiCallError(429, "Too many"));
    await expect(getJson("/api/z")).rejects.toMatchObject({ status: 500, message: "Request failed" });
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ method: "POST", body: JSON.stringify({ a: 1 }) });
  });
});
