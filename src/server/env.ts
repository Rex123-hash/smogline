import "server-only";
import { z } from "zod";

/** Raw environment as read from `process.env` (or a test double). */
export type EnvSource = Readonly<Record<string, string | undefined>>;

export interface ServerEnv {
  readonly production: boolean;
  /** `live` calls Open-Meteo; `fixture` serves a recorded Delhi November forecast (tests and offline demos only). */
  readonly dataMode: "live" | "fixture";
  readonly ai: {
    readonly enabled: boolean;
    /** `vertex` uses the Cloud Run service account; `fixture` returns scripted answers in tests. */
    readonly provider: "vertex" | "fixture";
    readonly model: string;
    readonly fallbackModel: string | undefined;
    readonly project: string | undefined;
    readonly location: string;
  };
  readonly allowedOrigins: readonly string[];
}

/** Thrown when configuration is invalid. The message lists variable names only, never values. */
export class EnvError extends Error {
  constructor(readonly invalidKeys: readonly string[]) {
    super(`Invalid server configuration: ${invalidKeys.join(", ")}`);
    this.name = "EnvError";
  }
}

const text = z.string().trim().min(1).max(200);

const rawSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATA_MODE: z.enum(["live", "fixture"]).default("live"),
    AI_ENABLED: z.enum(["true", "false"]).default("false"),
    AI_PROVIDER: z.enum(["vertex", "fixture"]).default("vertex"),
    GEMINI_MODEL: text.default("gemini-3.5-flash-lite"),
    GEMINI_FALLBACK_MODEL: text.optional(),
    GOOGLE_CLOUD_PROJECT: text.optional(),
    GOOGLE_CLOUD_LOCATION: text.default("global"),
    ALLOWED_ORIGINS: z.string().max(2000).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.AI_ENABLED === "true" && env.AI_PROVIDER === "vertex" && !env.GOOGLE_CLOUD_PROJECT) {
      ctx.addIssue({ code: "custom", path: ["GOOGLE_CLOUD_PROJECT"], message: "required" });
    }
    // Scripted AI answers only ever run against the recorded forecast, never against live data.
    if (env.AI_PROVIDER === "fixture" && env.DATA_MODE !== "fixture") {
      ctx.addIssue({ code: "custom", path: ["AI_PROVIDER"], message: "fixture AI needs DATA_MODE=fixture" });
    }
  });

const origins = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter((o) => URL.canParse(o) && new URL(o).origin === o);

/**
 * Validates the server environment. Parsing is cheap, so routes read it per request instead of
 * caching a snapshot that tests would have to reset. There is no API key: Gemini on Vertex AI
 * authenticates as the Cloud Run service account.
 */
export function parseServerEnv(source: EnvSource): ServerEnv {
  const result = rawSchema.safeParse(source);
  if (!result.success) {
    throw new EnvError([...new Set(result.error.issues.map((i) => String(i.path[0] ?? "unknown")))]);
  }
  const env = result.data;
  return {
    production: env.NODE_ENV === "production",
    dataMode: env.DATA_MODE,
    ai: {
      enabled: env.AI_ENABLED === "true",
      provider: env.AI_PROVIDER,
      model: env.GEMINI_MODEL,
      fallbackModel: env.GEMINI_FALLBACK_MODEL,
      project: env.GOOGLE_CLOUD_PROJECT,
      location: env.GOOGLE_CLOUD_LOCATION,
    },
    allowedOrigins: origins(env.ALLOWED_ORIGINS),
  };
}
