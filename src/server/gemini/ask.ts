import "server-only";
import type { Content } from "@google/genai";
import type { AskRequest, AskResponse } from "@/lib/api/contracts";
import type { EngineContext, TimeWindow } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";
import type { ServerEnv } from "@/server/env";
import { GEMINI_TIMEOUT_MS, withModels, type GeminiPort } from "@/server/gemini/client";
import { allowedNumbers, usesOnlyKnownNumbers } from "@/server/gemini/guard";
import { ASK_SYSTEM, askUserTurn } from "@/server/gemini/prompts";
import { runTool, TOOL_DECLARATIONS } from "@/server/gemini/tools";

/** At most three rounds of tool calls before the model must answer. */
export const MAX_TOOL_ROUNDS = 3;
/** Answers are capped server-side, whatever the model sends. */
export const MAX_ANSWER_CHARS = 1_200;

const FOLLOW_UPS = {
  en: {
    walk: "When is the best time for a 30-minute walk?",
    metro: "Is switching to the metro worth it?",
    windows: "Should I open the windows today?",
    school: "Do the children need masks for school?",
  },
  hi: {
    walk: "30 मिनट की सैर का सबसे अच्छा समय कब है?",
    metro: "क्या मेट्रो लेना फ़ायदेमंद है?",
    windows: "क्या आज खिड़कियाँ खोलनी चाहिए?",
    school: "क्या बच्चों को स्कूल के लिए मास्क चाहिए?",
  },
} as const;

/** Two suggested next questions that fit this household and differ from the one just asked. */
export function followUpsFor(request: AskRequest): string[] {
  const { profile } = request.context;
  const words = FOLLOW_UPS[profile.language];
  const candidates: (string | null)[] = [
    profile.commute.mode === "car" || profile.commute.mode === "two_wheeler" ? words.metro : null,
    profile.members.children > 0 ? words.school : null,
    words.walk,
    words.windows,
  ];
  return candidates.filter((q): q is string => q !== null && q !== request.question).slice(0, 2);
}

/** A rule-written answer from the plan's windows, used when Gemini is unavailable or fails the number check. */
export function fallbackAnswer(ctx: EngineContext): string {
  const { cleanest, worst } = ctx.windows;
  const parts = [
    cleanest
      ? `The cleanest air left today is ${rangeLabel(cleanest.start, cleanest.end)}, about ${cleanest.meanPm25} µg/m³ of PM2.5.`
      : null,
    worst
      ? `Avoid being outside ${rangeLabel(worst.start, worst.end)}, the worst stretch at about ${worst.meanPm25} µg/m³.`
      : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? parts.join(" ") : "There isn't enough forecast left today; try the plan for tomorrow.";
}

const label = (w: TimeWindow | null) => (w ? { time: rangeLabel(w.start, w.end), meanPm25: w.meanPm25 } : null);

function contextFor(request: AskRequest, ctx: EngineContext) {
  return {
    place: request.context.placeName,
    day: request.context.day,
    language: request.context.profile.language,
    household: request.context.profile.members,
    commute: request.context.profile.commute.mode,
    cleanestWindow: label(ctx.windows.cleanest),
    worstWindow: label(ctx.windows.worst),
    severeDay: ctx.severe,
  };
}

/**
 * Answers a follow-up question. Gemini may call the engine's tools (up to three rounds) and must
 * use only the numbers they return; an answer with any unknown number is replaced by facts from
 * the plan. Every tool run is listed in `checked` so the user can see the working.
 */
export async function askSmogline(
  request: AskRequest,
  ctx: EngineContext,
  deps: { ai: ServerEnv["ai"]; port: GeminiPort },
): Promise<AskResponse> {
  const followUps = followUpsFor(request);
  const facts = contextFor(request, ctx);
  const contents: Content[] = request.history.flatMap((turn) => [
    { role: "user", parts: [{ text: turn.q }] },
    { role: "model", parts: [{ text: turn.a }] },
  ]);
  contents.push({ role: "user", parts: [{ text: askUserTurn(facts, request.question) }] });
  const checked: string[] = [];
  const toolResults: unknown[] = [];
  const answer = await withModels(deps.ai, async (model) => {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
      const result = await deps.port({
        model,
        system: ASK_SYSTEM,
        contents,
        tools: round < MAX_TOOL_ROUNDS ? TOOL_DECLARATIONS : undefined,
        temperature: 0.3,
        maxOutputTokens: 600,
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      });
      if (result.functionCalls.length === 0) return result.text;
      if (result.modelContent) contents.push(result.modelContent);
      const parts = result.functionCalls.map((call) => {
        const run = runTool(call.name, call.args, ctx);
        if (run.label) checked.push(run.label);
        toolResults.push(run.result);
        return { functionResponse: { name: call.name, response: { result: run.result } } };
      });
      contents.push({ role: "user", parts });
    }
    return "";
  });
  const trimmed = answer.trim().slice(0, MAX_ANSWER_CHARS);
  const trusted =
    trimmed.length > 0 && usesOnlyKnownNumbers(trimmed, allowedNumbers(facts, toolResults, request.question));
  return trusted
    ? { answer: trimmed, followUps, checked, source: "gemini" }
    : { answer: fallbackAnswer(ctx), followUps, checked, source: "fallback" };
}
