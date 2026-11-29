import "server-only";
import type { IntakeRequest, IntakeResponse } from "@/lib/api/contracts";
import { DEFAULT_PROFILE, profileSchema, type Profile } from "@/lib/profile/schema";
import type { ServerEnv } from "@/server/env";
import { GEMINI_TIMEOUT_MS, withModels, type GeminiPort } from "@/server/gemini/client";
import { INTAKE_SYSTEM, intakeUserTurn } from "@/server/gemini/prompts";
import { geminiSchema, intakeOutputSchema, type IntakeOutput } from "@/server/gemini/schema";

/** Applies the fields Gemini extracted on top of the defaults; anything it left out keeps its default. */
export function applyIntake(base: Profile, out: IntakeOutput, language: Profile["language"]): Profile {
  const members = { adults: out.adults, children: out.children, elderly: out.elderly };
  const sensitive = { asthmaOrCopd: out.asthmaOrCopd, heartCondition: out.heartCondition, pregnancy: out.pregnancy };
  const commute = { mode: out.commuteMode, distanceKm: out.distanceKm, daysPerWeek: out.daysPerWeek };
  const home = { hasPurifier: out.hasPurifier, cooksWith: out.cooksWith, heating: out.heating };
  return profileSchema.parse({
    members: { ...base.members, ...defined(members) },
    sensitive: { ...base.sensitive, ...defined(sensitive) },
    commute: { ...base.commute, ...defined(commute) },
    home: { ...base.home, ...defined(home) },
    outdoorHabits: [...new Set(out.outdoorHabits ?? base.outdoorHabits)],
    language,
  });
}

/** Drops undefined fields so they don't overwrite defaults when spread. */
function defined<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/**
 * Turns "We're four, my father-in-law has asthma, I drive 14 km to Gurugram" into a profile the
 * user then checks in the form. The form is always the source of truth; this only pre-fills it.
 */
export async function profileFromText(
  request: IntakeRequest,
  deps: { ai: ServerEnv["ai"]; port: GeminiPort },
): Promise<IntakeResponse> {
  const output = await withModels(deps.ai, async (model) => {
    const result = await deps.port({
      model,
      system: INTAKE_SYSTEM,
      contents: [{ role: "user", parts: [{ text: intakeUserTurn(request.text, request.language) }] }],
      responseSchema: geminiSchema(intakeOutputSchema),
      temperature: 0.1,
      maxOutputTokens: 500,
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    return intakeOutputSchema.parse(JSON.parse(result.text));
  });
  return { profile: applyIntake(DEFAULT_PROFILE, output, request.language), understood: output.understood };
}
