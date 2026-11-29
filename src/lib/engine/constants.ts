/**
 * Every threshold and factor the engine uses, in one place. Values are approximate and are
 * labelled "estimate" in the UI; docs/IMPACT_METHOD.md lists the same table with sources.
 */

/** Daytime hours searched for clean and dirty windows: 6 am up to 10 pm. */
export const DAYTIME = { start: 6, end: 22 } as const;

/** Winter inversion hours (10 pm to 9 am), when cold air traps smoke near the ground. */
export const INVERSION = { start: 22, end: 9 } as const;

export const CLEAN_WINDOW_HOURS = 2;
export const WORST_WINDOW_HOURS = 3;

/** Airing the house only helps when the cleanest window is at least 25% below the day's median PM2.5. */
export const VENTILATE_MAX_RATIO = 0.75;

/** Moving an activity is only suggested when the new time is at least 15% cleaner. */
export const MIN_MOVE_GAIN = 0.15;

/** Adult breathing rates in m³/h. Approximate, from US EPA Exposure Factors Handbook ranges. */
export const BREATHING_M3_PER_H = { rest: 0.5, light: 1.0, brisk: 1.6 } as const;
export type Exertion = keyof typeof BREATHING_M3_PER_H;

/** Indoor/outdoor PM2.5 ratios (assumptions, stated in the README). */
export const INDOOR_RATIO = {
  windowsOpen: 1.0,
  windowsClosed: 0.7,
  sealedGaps: 0.6,
  diyBoxFanFilter: 0.5,
  closedWithPurifier: 0.35,
} as const;

/** In-vehicle ratios to outdoor PM2.5 (assumptions). */
export const VEHICLE_RATIO = { carFreshAir: 1.0, carRecirculation: 0.6, metroCoach: 0.5, busOrOpen: 1.0 } as const;

/** Share of PM2.5 a worn N95 removes in daily use, allowing for imperfect fit (lab rating is 95%). */
export const MASK_REAL_WORLD_REDUCTION = 0.6;

/** kg CO2 per passenger-km. Approximate Indian averages, labelled as such in the UI. */
export const CO2_KG_PER_KM = {
  car: 0.17,
  two_wheeler: 0.05,
  bus: 0.03,
  metro: 0.03,
  walk_cycle: 0,
  wfh: 0,
} as const;

export const CARPOOL_SIZE = 3;

/** Typical start hour and length (hours) of each outdoor habit before any change. */
export const USUAL_SLOTS = {
  morning_walk: { start: 6, hours: 1, exertion: "brisk" },
  school_walk: { start: 7, hours: 1, exertion: "light" },
  evening_play: { start: 17, hours: 2, exertion: "brisk" },
  outdoor_work: { start: 10, hours: 6, exertion: "light" },
} as const;

/** The school walk cannot move: it must stay between 7 and 9 am. */
export const SCHOOL_WALK_BOUNDS = { start: 7, end: 9 } as const;

/** Usual commute departure hours (out and back). */
export const COMMUTE_HOURS = { out: 9, back: 18 } as const;

/** Average door-to-door speeds (km/h) used to turn commute distance into time spent travelling. */
export const COMMUTE_SPEED_KMH = { car: 22, two_wheeler: 25, bus: 15, metro: 30, walk_cycle: 10, wfh: 1 } as const;

/** Stubble-burning season in north India, 15 Oct to 30 Nov (month is 1-based). */
export const STUBBLE_SEASON = { from: { month: 10, day: 15 }, to: { month: 11, day: 30 } } as const;

/** Indicative AQI from which the Severe-day protocol applies. */
export const SEVERE_AQI = 401;

/** Hours of the day spent asleep at home (10 pm to 6 am). */
export const SLEEP = { start: 22, end: 6 } as const;

/** The main plan never shows more than this many timed and indoor items. */
export const MAX_PLAN_ITEMS = 8;
export const TOP_ITEMS = 3;
