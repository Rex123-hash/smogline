import "server-only";
import type { FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { ACTIVITIES, bestWindowFor, commuteSwitch, compareTimes, hourlyAir } from "@/lib/engine/simulate";
import type { EngineContext } from "@/lib/engine/types";
import { hourLabel } from "@/lib/format";
import { COMMUTE_MODES } from "@/lib/profile/schema";

const hour = z.number().int().min(0).max(23);
const duration = z.number().int().min(1).max(6);

const argSchemas = {
  hourly_air: z.object({ fromHour: hour, toHour: z.number().int().min(1).max(24) }),
  best_window: z.object({
    durationHours: duration,
    earliestHour: hour.optional(),
    latestHour: z.number().int().min(1).max(24).optional(),
  }),
  compare_times: z.object({
    activity: z.enum(Object.keys(ACTIVITIES) as [keyof typeof ACTIVITIES]),
    durationHours: duration,
    startHourA: hour,
    startHourB: hour,
  }),
  commute_switch: z.object({ toMode: z.enum(COMMUTE_MODES) }),
} as const;

export type ToolName = keyof typeof argSchemas;

const int = (description: string) => ({ type: "integer", description });

/** The functions Gemini may call. Each maps to a tested engine function; Gemini never computes numbers itself. */
export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "hourly_air",
    description: "Hourly PM2.5 (µg/m³) and CPCB category for the planned day, between two hours (24-hour clock).",
    parametersJsonSchema: {
      type: "object",
      properties: { fromHour: int("first hour, 0-23"), toHour: int("end hour, exclusive, 1-24") },
      required: ["fromHour", "toHour"],
    },
  },
  {
    name: "best_window",
    description: "The cleanest stretch of a given length on the planned day, optionally between two hours.",
    parametersJsonSchema: {
      type: "object",
      properties: { durationHours: int("1-6"), earliestHour: int("0-23"), latestHour: int("1-24") },
      required: ["durationHours"],
    },
  },
  {
    name: "compare_times",
    description: "Compares the PM2.5 dose of the same activity at two start times on the planned day.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        activity: { type: "string", enum: Object.keys(ACTIVITIES) },
        durationHours: int("1-6"),
        startHourA: int("0-23"),
        startHourB: int("0-23"),
      },
      required: ["activity", "durationHours", "startHourA", "startHourB"],
    },
  },
  {
    name: "commute_switch",
    description: "CO2 saved per week and the change in commute PM2.5 dose if the household switched commute mode.",
    parametersJsonSchema: {
      type: "object",
      properties: { toMode: { type: "string", enum: [...COMMUTE_MODES] } },
      required: ["toMode"],
    },
  },
];

/** A plain label for what a tool checked, shown under the answer so people can see the working. */
function label(name: ToolName, args: Record<string, unknown>): string {
  const h = (key: string) => hourLabel(Number(args[key]));
  if (name === "hourly_air") return `Read the hourly forecast, ${h("fromHour")} to ${h("toHour")}`;
  if (name === "best_window") return `Found the cleanest ${String(args.durationHours)}-hour window`;
  if (name === "compare_times") return `Compared ${h("startHourA")} with ${h("startHourB")}`;
  return `Worked out a switch to ${String(args.toMode).replace("_", " ")}`;
}

/** Validates a tool call's arguments and runs it against the engine. Invalid calls get an error object, not an exception. */
export function runTool(
  name: string,
  rawArgs: Record<string, unknown>,
  ctx: EngineContext,
): { result: unknown; label: string | null } {
  if (!(name in argSchemas)) return { result: { error: "unknown tool" }, label: null };
  const tool = name as ToolName;
  const parsed = argSchemas[tool].safeParse(rawArgs);
  if (!parsed.success) return { result: { error: "invalid arguments" }, label: null };
  const args = parsed.data as Record<string, unknown>;
  return { result: execute(tool, args, ctx), label: label(tool, args) };
}

function execute(tool: ToolName, args: Record<string, unknown>, ctx: EngineContext): unknown {
  switch (tool) {
    case "hourly_air": {
      const a = argSchemas.hourly_air.parse(args);
      return hourlyAir(ctx.hours, a.fromHour, a.toHour);
    }
    case "best_window": {
      const a = argSchemas.best_window.parse(args);
      return bestWindowFor(ctx.hours, a.durationHours, ctx.fromHour, a.earliestHour, a.latestHour);
    }
    case "compare_times": {
      const a = argSchemas.compare_times.parse(args);
      return compareTimes(ctx.hours, a.activity, a.durationHours, a.startHourA, a.startHourB);
    }
    case "commute_switch":
      return commuteSwitch(ctx, argSchemas.commute_switch.parse(args).toMode);
  }
}
