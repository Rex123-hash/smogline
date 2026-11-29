import { describe, expect, it, vi } from "vitest";
import type { AskRequest } from "@/lib/api/contracts";
import { DEFAULT_PROFILE } from "@/lib/profile/schema";
import type { ServerEnv } from "@/server/env";
import { askSmogline, fallbackAnswer, followUpsFor, MAX_ANSWER_CHARS } from "@/server/gemini/ask";
import type { GeminiPort, GenerateResult } from "@/server/gemini/client";
import { runTool } from "@/server/gemini/tools";
import { contextFor, delhiDay, flatDay } from "../support/builders";

const ai: ServerEnv["ai"] = {
  enabled: true,
  provider: "vertex",
  model: "m",
  fallbackModel: undefined,
  project: "p",
  location: "global",
};
const ctx = contextFor(delhiDay(), {}, { fromHour: 6 });
const request = (question: string, profile = DEFAULT_PROFILE): AskRequest => ({
  question,
  history: [{ q: "hi", a: "hello" }],
  context: { lat: 28.7, lon: 77.1, placeName: "Rohini", day: "today", profile },
});
const text = (t: string): GenerateResult => ({ text: t, functionCalls: [], modelContent: undefined });
const call = (name: string, args: Record<string, unknown>): GenerateResult => ({
  text: "",
  functionCalls: [{ name, args }],
  modelContent: { role: "model", parts: [{ functionCall: { name, args } }] },
});

describe("tools", () => {
  it("run the engine with validated arguments and label what they checked", () => {
    expect(
      runTool("compare_times", { activity: "walk", durationHours: 1, startHourA: 7, startHourB: 14 }, ctx),
    ).toMatchObject({ label: "Compared 7 am with 2 pm", result: { cleaner: "2 pm" } });
    expect(runTool("best_window", { durationHours: 2 }, ctx).label).toBe("Found the cleanest 2-hour window");
    expect(runTool("hourly_air", { fromHour: 6, toHour: 8 }, ctx).label).toBe("Read the hourly forecast, 6 am to 8 am");
    expect(runTool("commute_switch", { toMode: "metro" }, ctx).label).toBe("Worked out a switch to metro");
  });

  it("answer bad calls with an error object instead of throwing", () => {
    expect(runTool("delete_everything", {}, ctx)).toEqual({ result: { error: "unknown tool" }, label: null });
    expect(runTool("best_window", { durationHours: 99 }, ctx)).toEqual({
      result: { error: "invalid arguments" },
      label: null,
    });
  });
});

describe("askSmogline", () => {
  it("runs the tool loop and returns an answer that uses only tool numbers", async () => {
    const port = vi
      .fn<GeminiPort>()
      .mockResolvedValueOnce(
        call("compare_times", { activity: "walk", durationHours: 1, startHourA: 7, startHourB: 14 }),
      )
      .mockResolvedValueOnce(text("Go at 2 pm: about 54% less smoke than at 7 am."));
    const out = await askSmogline(request("Walk at 7 or 2?"), ctx, { ai, port });
    expect(out).toMatchObject({ source: "gemini", checked: ["Compared 7 am with 2 pm"] });
    expect(out.answer).toContain("54%");
    const secondCall = port.mock.calls[1]?.[0];
    expect(secondCall?.contents.some((c) => c.parts?.some((p) => p.functionResponse))).toBe(true);
  });

  it("replaces an answer containing an unverified number with facts from the plan", async () => {
    const out = await askSmogline(request("Is it safe?"), ctx, {
      ai,
      port: () => Promise.resolve(text("It is 87% safer.")),
    });
    expect(out.source).toBe("fallback");
    expect(out.answer).toBe(fallbackAnswer(ctx));
  });

  it("stops offering tools after three rounds and caps the answer length", async () => {
    const port = vi
      .fn<GeminiPort>()
      .mockResolvedValueOnce(call("best_window", { durationHours: 1 }))
      .mockResolvedValueOnce(call("best_window", { durationHours: 1 }))
      .mockResolvedValueOnce(call("best_window", { durationHours: 1 }))
      .mockResolvedValueOnce(text("ok ".repeat(800)));
    const out = await askSmogline(request("When?"), ctx, { ai, port });
    expect(port.mock.calls[3]?.[0].tools).toBeUndefined();
    expect(out.answer.length).toBeLessThanOrEqual(MAX_ANSWER_CHARS);
  });

  it("falls back when the model never answers in text", async () => {
    const out = await askSmogline(request("When?"), ctx, {
      ai,
      port: () => Promise.resolve(call("best_window", { durationHours: 1 })),
    });
    expect(out.source).toBe("fallback");
  });

  it("suggests follow-ups that fit the household, in its language", () => {
    expect(followUpsFor(request("x"))).toEqual([
      "Is switching to the metro worth it?",
      "Do the children need masks for school?",
    ]);
    const hindi = {
      ...DEFAULT_PROFILE,
      language: "hi" as const,
      commute: { mode: "wfh" as const, distanceKm: 0, daysPerWeek: 0 },
      members: { adults: 1, children: 0, elderly: 0 },
    };
    expect(followUpsFor(request("x", hindi))).toHaveLength(2);
  });

  it("has a plain fallback when no window is left", () => {
    expect(fallbackAnswer(contextFor(flatDay(100), {}, { fromHour: 23 }))).toContain("tomorrow");
  });
});
