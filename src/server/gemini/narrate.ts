import "server-only";
import { categoryOf, type AqiCategory } from "@/lib/air/naqi";
import type { Narrative, TextSource } from "@/lib/api/contracts";
import type { EnginePlan, TimeWindow } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";
import { categoryKey, translator } from "@/lib/i18n";
import type { Profile } from "@/lib/profile/schema";
import { fingerprint, TtlCache } from "@/server/cache";
import type { ServerEnv } from "@/server/env";
import { GEMINI_TIMEOUT_MS, withModels, type GeminiPort } from "@/server/gemini/client";
import { fallbackNarrative } from "@/server/gemini/fallback";
import { allowedNumbers, usesOnlyKnownNumbers } from "@/server/gemini/guard";
import { PLAN_SYSTEM, PROMPT_VERSION } from "@/server/gemini/prompts";
import { geminiSchema, narrativeOutputSchema, type NarrativeOutput } from "@/server/gemini/schema";
import { log } from "@/server/log";

/** "Very Poor" or "बहुत ख़राब", never "very_poor": Gemini copies what it is given, so it gets the reader's own words. */
const categoryWord = (category: AqiCategory, language: Profile["language"]) =>
  translator(language)(categoryKey(category));

const NARRATIVE_TTL_MS = 30 * 60_000;
const narratives = new TtlCache<Narrative>(NARRATIVE_TTL_MS, 100);

/** The JSON Gemini receives: the engine's decisions and numbers, and a household summary without names. */
export function planPromptInput(plan: EnginePlan, place: string, profile: Profile) {
  const window = (w: TimeWindow | null) =>
    w
      ? { time: rangeLabel(w.start, w.end), meanPm25: w.meanPm25, category: categoryWord(w.category, profile.language) }
      : null;
  return {
    place,
    planFor: plan.day,
    date: plan.date,
    language: profile.language,
    indicativeAqiNow: plan.aqiNow,
    aqiNowCategory: plan.aqiNow === null ? null : categoryWord(categoryOf(plan.aqiNow), profile.language),
    severeDay: plan.severe,
    stubbleSeason: plan.stubbleSeason,
    cleanestWindow: window(plan.windows.cleanest),
    worstWindow: window(plan.windows.worst),
    household: { ...profile.members, sensitive: profile.sensitive, commute: profile.commute.mode },
    recommendations: plan.recommendations.map((r) => ({
      id: r.id,
      title: r.title,
      detail: r.detail,
      impact: r.impact.note,
    })),
  };
}

/**
 * Keeps Gemini's words only where they pass every check: known ids, and no number that was not in
 * the input. Anything that fails falls back to the engine's own words for that item.
 */
export function mergeNarrative(output: NarrativeOutput, fallback: Narrative, allowed: ReadonlySet<number>): Narrative {
  const safe = (text: string) => usesOnlyKnownNumbers(text, allowed);
  const items = { ...fallback.items };
  for (const item of output.items) {
    if (item.id in items && safe(item.title) && safe(item.why)) items[item.id] = { title: item.title, why: item.why };
  }
  return {
    headline: safe(output.headline) ? output.headline : fallback.headline,
    summary: safe(output.summary) ? output.summary : fallback.summary,
    items,
  };
}

export interface NarrateDeps {
  ai: ServerEnv["ai"];
  port: GeminiPort;
}

/**
 * One Gemini call per plan (all items in one JSON answer), cached for 30 minutes by a hash of the
 * input. On any failure or timeout the rule-written narrative is returned with source "fallback".
 */
export async function narratePlan(
  plan: EnginePlan,
  place: string,
  profile: Profile,
  deps: NarrateDeps,
): Promise<{ narrative: Narrative; source: TextSource }> {
  const fallback = fallbackNarrative(plan, place);
  if (!deps.ai.enabled) return { narrative: fallback, source: "fallback" };
  const input = planPromptInput(plan, place, profile);
  const started = Date.now();
  try {
    const { value } = await narratives.get(fingerprint([PROMPT_VERSION, deps.ai.model, input]), () =>
      withModels(deps.ai, async (model) => {
        const result = await deps.port({
          model,
          system: PLAN_SYSTEM,
          contents: [{ role: "user", parts: [{ text: JSON.stringify(input) }] }],
          responseSchema: geminiSchema(narrativeOutputSchema),
          temperature: 0.4,
          maxOutputTokens: 1_200,
          signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        });
        const output = narrativeOutputSchema.parse(JSON.parse(result.text));
        return mergeNarrative(output, fallback, allowedNumbers(input));
      }),
    );
    log("narrate", { result: "gemini", ms: Date.now() - started });
    return { narrative: value, source: "gemini" };
  } catch {
    log("narrate", { result: "fallback", ms: Date.now() - started });
    return { narrative: fallback, source: "fallback" };
  }
}
