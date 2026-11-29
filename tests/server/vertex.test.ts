import type * as GenAi from "@google/genai";
import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
const constructed: unknown[] = [];

vi.mock("@google/genai", async (importOriginal) => {
  const actual = await importOriginal<typeof GenAi>();
  class FakeGoogleGenAI {
    models = { generateContent };
    constructor(options: unknown) {
      constructed.push(options);
    }
  }
  return { ...actual, GoogleGenAI: FakeGoogleGenAI };
});

const { vertexPort, SAFETY_SETTINGS } = await import("@/server/gemini/client");
const ai = {
  enabled: true,
  provider: "vertex" as const,
  model: "m",
  fallbackModel: undefined,
  project: "proj",
  location: "global",
};

describe("vertexPort", () => {
  beforeEach(() => generateContent.mockReset());

  it("authenticates with the project (no API key) and sends JSON mode, safety settings and the abort signal", async () => {
    generateContent.mockResolvedValue({ text: '{"ok":true}', functionCalls: undefined, candidates: [] });
    const signal = new AbortController().signal;
    const out = await vertexPort(ai)({
      model: "m",
      system: "sys",
      contents: [],
      responseSchema: { type: "object" },
      temperature: 0.4,
      maxOutputTokens: 10,
      signal,
    });
    expect(constructed[0]).toEqual({ enterprise: true, project: "proj", location: "global" });
    const config = (generateContent.mock.calls[0]?.[0] as { config: Record<string, unknown> }).config;
    expect(config).toMatchObject({
      systemInstruction: "sys",
      responseMimeType: "application/json",
      abortSignal: signal,
      safetySettings: SAFETY_SETTINGS,
    });
    expect(config).not.toHaveProperty("tools");
    expect(out).toEqual({ text: '{"ok":true}', functionCalls: [], modelContent: undefined });
  });

  it("passes tools and returns function calls with the model's turn", async () => {
    const content = { role: "model", parts: [] };
    generateContent.mockResolvedValue({
      text: undefined,
      functionCalls: [{ name: "best_window", args: { durationHours: 1 } }, {}],
      candidates: [{ content }],
    });
    const out = await vertexPort(ai)({
      model: "m",
      system: "s",
      contents: [],
      tools: [{ name: "best_window" }],
      temperature: 0.3,
      maxOutputTokens: 10,
      signal: new AbortController().signal,
    });
    expect((generateContent.mock.calls[0]?.[0] as { config: { tools: unknown } }).config.tools).toEqual([
      { functionDeclarations: [{ name: "best_window" }] },
    ]);
    expect(out).toEqual({
      text: "",
      functionCalls: [
        { name: "best_window", args: { durationHours: 1 } },
        { name: "", args: {} },
      ],
      modelContent: content,
    });
  });

  it("reuses one client per project and location", async () => {
    generateContent.mockResolvedValue({ text: "x", candidates: [] });
    const before = constructed.length;
    await vertexPort(ai)({
      model: "m",
      system: "s",
      contents: [],
      temperature: 0,
      maxOutputTokens: 1,
      signal: new AbortController().signal,
    });
    await vertexPort({ ...ai, location: "asia-south1" })({
      model: "m",
      system: "s",
      contents: [],
      temperature: 0,
      maxOutputTokens: 1,
      signal: new AbortController().signal,
    });
    expect(constructed.length - before).toBe(1);
  });
});
