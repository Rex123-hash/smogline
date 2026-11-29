import { z } from "zod";
import type { AqiCategory } from "@/lib/air/naqi";
import type { Place } from "@/lib/air/types";
import type { EnginePlan } from "@/lib/engine/types";
import { LANGUAGES, profileSchema, type Profile } from "@/lib/profile/schema";

/** Request and response shapes shared by the API routes and the browser. Requests reject unknown keys. */

const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);
const placeName = z.string().trim().min(1).max(120);
const day = z.enum(["today", "tomorrow"]);

export const planRequestSchema = z.object({ lat, lon, placeName, day, profile: profileSchema }).strict();
export type PlanRequest = z.infer<typeof planRequestSchema>;

export const askRequestSchema = z
  .object({
    question: z.string().trim().min(3).max(400),
    history: z.array(z.object({ q: z.string().max(400), a: z.string().max(1_200) }).strict()).max(3),
    context: z.object({ lat, lon, placeName, day, profile: profileSchema }).strict(),
  })
  .strict();
export type AskRequest = z.infer<typeof askRequestSchema>;

export const intakeRequestSchema = z
  .object({ text: z.string().trim().min(5).max(500), language: z.enum(LANGUAGES) })
  .strict();
export type IntakeRequest = z.infer<typeof intakeRequestSchema>;

/** Gemini's words for a plan, keyed by recommendation id. */
export interface Narrative {
  headline: string;
  summary: string;
  items: Record<string, { title: string; why: string }>;
}

export type TextSource = "gemini" | "fallback";

export interface PlanResponse {
  place: { name: string; lat: number; lon: number };
  generatedAt: string;
  plan: EnginePlan;
  narrative: Narrative;
  source: TextSource;
}

export interface AskResponse {
  answer: string;
  followUps: string[];
  /** Plain labels for the calculations the assistant ran, e.g. "Compared 7 am with 2 pm". */
  checked: string[];
  source: TextSource;
}

export interface IntakeResponse {
  profile: Profile;
  understood: string[];
}

export interface AirNowResponse {
  aqi: number | null;
  category: AqiCategory | null;
  pm25: number | null;
  pm10: number | null;
  time: string;
}

export type PlacesResponse = Place[];
