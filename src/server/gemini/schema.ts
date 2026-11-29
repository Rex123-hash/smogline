import "server-only";
import { z } from "zod";
import { COMMUTE_MODES, COOKING_FUELS, HEATING, OUTDOOR_HABITS } from "@/lib/profile/schema";

/** What Gemini returns for a plan: words only. Numbers stay in the engine's fields. */
export const narrativeOutputSchema = z.object({
  headline: z.string().min(3).max(120),
  summary: z.string().min(10).max(500),
  items: z
    .array(z.object({ id: z.string().max(60), title: z.string().min(3).max(140), why: z.string().min(5).max(400) }))
    .max(24),
});
export type NarrativeOutput = z.infer<typeof narrativeOutputSchema>;

/** Household fields Gemini may extract from a one-line description. Every field is optional. */
export const intakeOutputSchema = z.object({
  adults: z.number().int().min(1).max(10).optional(),
  children: z.number().int().min(0).max(10).optional(),
  elderly: z.number().int().min(0).max(10).optional(),
  asthmaOrCopd: z.boolean().optional(),
  heartCondition: z.boolean().optional(),
  pregnancy: z.boolean().optional(),
  commuteMode: z.enum(COMMUTE_MODES).optional(),
  distanceKm: z.number().min(0).max(100).optional(),
  daysPerWeek: z.number().int().min(0).max(7).optional(),
  hasPurifier: z.boolean().optional(),
  cooksWith: z.enum(COOKING_FUELS).optional(),
  heating: z.enum(HEATING).optional(),
  outdoorHabits: z.array(z.enum(OUTDOOR_HABITS)).max(4).optional(),
  understood: z.array(z.string().max(80)).max(8),
});
export type IntakeOutput = z.infer<typeof intakeOutputSchema>;

/**
 * Keywords removed from the schema sent to Gemini (Vertex rejects some bounds). The full Zod
 * schema still checks every bound when the answer comes back.
 */
const DROP = new Set([
  "$schema",
  "$id",
  "pattern",
  "format",
  "additionalProperties",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
]);

function prune(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(prune);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(Object.entries(node).flatMap(([k, v]) => (DROP.has(k) ? [] : [[k, prune(v)]])));
}

/** The response schema for Gemini, derived from the Zod contract so the two never disagree. */
export function geminiSchema(schema: z.ZodType): unknown {
  return prune(z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }));
}
