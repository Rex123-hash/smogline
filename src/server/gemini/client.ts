import "server-only";
import {
  ApiError,
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  type Content,
  type FunctionDeclaration,
} from "@google/genai";
import { AppError } from "@/lib/errors";
import type { ServerEnv } from "@/server/env";

/** Every Gemini call is abandoned after 15 seconds; the caller then uses its rule-based fallback. */
export const GEMINI_TIMEOUT_MS = 15_000;

export interface GenerateRequest {
  model: string;
  system: string;
  contents: Content[];
  /** JSON schema for structured output; omitted for tool-calling turns. */
  responseSchema?: unknown;
  tools?: FunctionDeclaration[];
  temperature: number;
  maxOutputTokens: number;
  signal: AbortSignal;
}

export interface GenerateResult {
  text: string;
  functionCalls: { name: string; args: Record<string, unknown> }[];
  /** The model's own turn, appended to the conversation before sending tool results back. */
  modelContent: Content | undefined;
}

/** The single seam between Smogline and Gemini. Tests and the offline demo inject a scripted port. */
export type GeminiPort = (request: GenerateRequest) => Promise<GenerateResult>;

/** Blocks harmful content at medium probability and above for every call. */
export const SAFETY_SETTINGS = [
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }));

let shared: { key: string; sdk: GoogleGenAI } | undefined;

/** One lazily created client per project/location. Vertex AI authenticates as the Cloud Run service account: no API key exists. */
function sdkFor(ai: ServerEnv["ai"]): GoogleGenAI {
  const key = `${ai.project ?? ""}|${ai.location}`;
  if (shared?.key !== key) {
    shared = { key, sdk: new GoogleGenAI({ enterprise: true, project: ai.project ?? "", location: ai.location }) };
  }
  return shared.sdk;
}

/** Gemini on Vertex AI through the official SDK. */
export function vertexPort(ai: ServerEnv["ai"]): GeminiPort {
  return async (request) => {
    const response = await sdkFor(ai).models.generateContent({
      model: request.model,
      contents: request.contents,
      config: {
        systemInstruction: request.system,
        temperature: request.temperature,
        maxOutputTokens: request.maxOutputTokens,
        safetySettings: SAFETY_SETTINGS,
        abortSignal: request.signal,
        labels: { service: "smogline" },
        ...(request.responseSchema
          ? { responseMimeType: "application/json", responseJsonSchema: request.responseSchema }
          : {}),
        ...(request.tools ? { tools: [{ functionDeclarations: request.tools }] } : {}),
      },
    });
    return {
      text: response.text ?? "",
      functionCalls: (response.functionCalls ?? []).map((c) => ({ name: c.name ?? "", args: c.args ?? {} })),
      modelContent: response.candidates?.[0]?.content,
    };
  };
}

/** Quota, overload and unknown-model errors are worth one try on the fallback model. */
export function worthRetrying(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 429 || error.status >= 500);
}

/**
 * Runs a Gemini call on the main model, then once on the fallback model if the first failed for
 * a reason another model could fix. Any other failure becomes `AppError("AI_UNAVAILABLE")`.
 */
export async function withModels<T>(ai: ServerEnv["ai"], call: (model: string) => Promise<T>): Promise<T> {
  const models = [ai.model, ai.fallbackModel].filter((m, i, all): m is string => Boolean(m) && all.indexOf(m) === i);
  for (const [index, model] of models.entries()) {
    try {
      return await call(model);
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (index === models.length - 1 || !worthRetrying(error)) throw new AppError("AI_UNAVAILABLE");
    }
  }
  throw new AppError("AI_UNAVAILABLE");
}
