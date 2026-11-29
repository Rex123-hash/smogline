import { z } from "zod";

export const COMMUTE_MODES = ["car", "two_wheeler", "metro", "bus", "walk_cycle", "wfh"] as const;
export const COOKING_FUELS = ["lpg", "png", "induction", "biomass_coal"] as const;
export const HEATING = ["none", "electric", "coal_wood"] as const;
export const OUTDOOR_HABITS = ["morning_walk", "school_walk", "evening_play", "outdoor_work"] as const;
export const LANGUAGES = ["en", "hi"] as const;

const count = (min: number) => z.number().int().min(min).max(10);

/**
 * The household profile. It lives only in the browser and is sent to the server per request;
 * the health flags are yes/no answers and are never logged or stored server-side.
 */
export const profileSchema = z
  .object({
    members: z.object({ adults: count(1), children: count(0), elderly: count(0) }).strict(),
    sensitive: z.object({ asthmaOrCopd: z.boolean(), heartCondition: z.boolean(), pregnancy: z.boolean() }).strict(),
    commute: z
      .object({
        mode: z.enum(COMMUTE_MODES),
        /** One-way distance in km. */
        distanceKm: z.number().min(0).max(100),
        daysPerWeek: z.number().int().min(0).max(7),
      })
      .strict(),
    home: z.object({ hasPurifier: z.boolean(), cooksWith: z.enum(COOKING_FUELS), heating: z.enum(HEATING) }).strict(),
    outdoorHabits: z
      .array(z.enum(OUTDOOR_HABITS))
      .max(OUTDOOR_HABITS.length)
      .refine((list) => new Set(list).size === list.length, "duplicate habit"),
    language: z.enum(LANGUAGES),
  })
  .strict();

export type Profile = z.infer<typeof profileSchema>;
export type CommuteMode = Profile["commute"]["mode"];
export type OutdoorHabit = Profile["outdoorHabits"][number];
export type Language = Profile["language"];

/** Sensible defaults so a family can press "Make my plan" in under 20 seconds. */
export const DEFAULT_PROFILE: Profile = {
  members: { adults: 2, children: 2, elderly: 1 },
  sensitive: { asthmaOrCopd: false, heartCondition: false, pregnancy: false },
  commute: { mode: "car", distanceKm: 12, daysPerWeek: 5 },
  home: { hasPurifier: false, cooksWith: "lpg", heating: "none" },
  outdoorHabits: ["morning_walk", "school_walk"],
  language: "en",
};

/**
 * The anonymous profile behind a shared community plan: a typical household with children and an
 * elder, no health flags, so a link passed around a housing society carries no one's private data.
 */
export const COMMUNITY_PROFILE: Profile = {
  members: { adults: 2, children: 2, elderly: 1 },
  sensitive: { asthmaOrCopd: false, heartCondition: false, pregnancy: false },
  commute: { mode: "metro", distanceKm: 10, daysPerWeek: 5 },
  home: { hasPurifier: false, cooksWith: "lpg", heating: "none" },
  outdoorHabits: ["morning_walk", "school_walk", "evening_play"],
  language: "en",
};

/** True when anyone at home needs extra care on smoggy days. */
export function hasSensitiveMember(profile: Profile): boolean {
  const s = profile.sensitive;
  return s.asthmaOrCopd || s.heartCondition || s.pregnancy || profile.members.elderly > 0;
}
