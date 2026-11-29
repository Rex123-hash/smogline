import "server-only";
import type { GeminiPort, GenerateRequest } from "@/server/gemini/client";
import { ASK_SYSTEM, INTAKE_SYSTEM } from "@/server/gemini/prompts";

/**
 * A scripted stand-in for Gemini, used only with DATA_MODE=fixture (end-to-end tests and offline
 * demos). It follows the same contract as the real port: JSON for plans and intake, one tool call
 * then a text answer for Ask.
 */
export const fixturePort: GeminiPort = (request: GenerateRequest) => {
  if (request.system === ASK_SYSTEM) return Promise.resolve(askTurn(request));
  if (request.system === INTAKE_SYSTEM) {
    const text = JSON.stringify({
      adults: 2,
      children: 2,
      elderly: 1,
      asthmaOrCopd: true,
      commuteMode: "car",
      distanceKm: 14,
      understood: ["2 adults, 2 children, 1 elder", "asthma at home", "drives 14 km"],
    });
    return Promise.resolve({ text, functionCalls: [], modelContent: undefined });
  }
  const input = JSON.parse(request.contents[0]?.parts?.[0]?.text ?? "{}") as {
    place?: string;
    recommendations?: { id: string; title: string; detail: string }[];
  };
  const text = JSON.stringify({
    headline: `A calmer day in ${input.place ?? "your area"} if you time it right`,
    summary: "The air is worst in the morning and clears a little after lunch. Plan outdoor time for the afternoon.",
    items: (input.recommendations ?? []).map((r) => ({ id: r.id, title: r.title, why: r.detail })),
  });
  return Promise.resolve({ text, functionCalls: [], modelContent: undefined });
};

function askTurn(request: GenerateRequest) {
  const answeredTool = request.contents.some((c) => c.parts?.some((p) => p.functionResponse));
  if (!answeredTool) {
    const call = { name: "best_window", args: { durationHours: 1 } };
    return { text: "", functionCalls: [call], modelContent: { role: "model", parts: [{ functionCall: call }] } };
  }
  return {
    text: "The cleanest hour for a walk is in the afternoon. Keep the morning indoors.",
    functionCalls: [],
    modelContent: undefined,
  };
}
