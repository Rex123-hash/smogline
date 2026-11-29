import { isPoorOrWorse } from "@/lib/air/naqi";
import { INDOOR_RATIO, VENTILATE_MAX_RATIO } from "@/lib/engine/constants";
import { sleepHours, type Exposure } from "@/lib/engine/exposure";
import { reductionPct } from "@/lib/engine/impact";
import { doseRecommendation, whoIsHome } from "@/lib/engine/rules";
import type { EngineContext, Recommendation } from "@/lib/engine/types";
import { hourLabel } from "@/lib/format";

const ratioPct = (from: number, to: number) => reductionPct(from, to);

/** Air the house for 15–20 minutes in the cleanest window, but only if it is ≥25% below the day's median. */
export function ventilation(ctx: EngineContext): Recommendation {
  const { cleanest, medianPm25 } = ctx.windows;
  if (cleanest !== null && medianPm25 !== null && cleanest.meanPm25 <= medianPm25 * VENTILATE_MAX_RATIO) {
    const pct = reductionPct(medianPm25, cleanest.meanPm25);
    return {
      id: "indoor.ventilate_window",
      category: "indoor",
      slot: { start: cleanest.start, end: cleanest.start + 1 },
      title: `Open the windows at ${hourLabel(cleanest.start)} for 15 minutes`,
      detail: `Stale indoor air builds up when the house stays shut. This is the one short window when the air outside is clearly cleaner, about ${cleanest.meanPm25} µg/m³.`,
      audience: ["everyone"],
      critical: false,
      impact: {
        doseReductionPct: pct,
        note: `The air you let in is about ${pct}% cleaner than a typical hour today.`,
        method: `Cleanest 2-hour window ${cleanest.meanPm25} µg/m³ vs the day's median ${Math.round(medianPm25)} µg/m³. We only suggest airing when it is at least ${Math.round((1 - VENTILATE_MAX_RATIO) * 100)}% cleaner.`,
      },
    };
  }
  const pct = ratioPct(INDOOR_RATIO.windowsOpen, INDOOR_RATIO.windowsClosed);
  return {
    id: "indoor.keep_shut",
    category: "indoor",
    slot: "anytime",
    title: "Keep the windows shut all day",
    detail: "No hour today is clean enough to be worth airing the house. Open briefly only to let cooking fumes out.",
    audience: ["everyone"],
    critical: false,
    impact: {
      doseReductionPct: pct,
      note: `Shut windows keep indoor PM2.5 about ${pct}% below the air outside.`,
      method: `Indoor/outdoor ratio assumed ${INDOOR_RATIO.windowsClosed} with windows shut vs ${INDOOR_RATIO.windowsOpen} with windows open.`,
    },
  };
}

/** Run the purifier through the inversion night, or build a box-fan filter if there is none. */
export function nightFilter(ctx: EngineContext): Recommendation {
  const before: Exposure = { hours: sleepHours(), fraction: 1, ratio: INDOOR_RATIO.windowsClosed, exertion: "rest" };
  const who = whoIsHome(ctx);
  if (ctx.profile.home.hasPurifier) {
    return doseRecommendation(
      ctx,
      {
        id: "indoor.purifier_night",
        category: "indoor",
        slot: { start: 22, end: 24 },
        title: "Run the purifier on high in the bedroom, 10 pm–6 am, door shut",
        detail: `Night is when cold air traps smoke near the ground. Put the purifier where ${who} sleeps, a metre from the wall.`,
        audience: ["everyone"],
        critical: false,
      },
      { before, after: { ...before, ratio: INDOOR_RATIO.closedWithPurifier } },
      (pct) => `Cuts the night-time dose in that room by about ${pct}%.`,
      `Indoor/outdoor ratio ${INDOOR_RATIO.windowsClosed} with windows shut vs ${INDOOR_RATIO.closedWithPurifier} with a right-sized HEPA purifier, door shut.`,
    );
  }
  return doseRecommendation(
    ctx,
    {
      id: "indoor.diy_filter",
      category: "indoor",
      slot: { start: 22, end: 24 },
      title: "Make a box-fan filter for the bedroom tonight",
      detail: `Tape a MERV-13 filter to the back of a box fan and run it where ${who} sleeps. It is the cheapest filter that really works.`,
      audience: ["everyone"],
      critical: false,
    },
    { before, after: { ...before, ratio: INDOOR_RATIO.diyBoxFanFilter } },
    (pct) => `Cuts the night-time dose in that room by about ${pct}%.`,
    `Indoor/outdoor ratio ${INDOOR_RATIO.windowsClosed} with windows shut vs about ${INDOOR_RATIO.diyBoxFanFilter} with a DIY box-fan filter (assumption).`,
  );
}

/** Note-only hacks: no reliable number exists, so we say so instead of guessing. */
function noteOnly(id: string, title: string, detail: string, note: string): Recommendation {
  return {
    id,
    category: "indoor",
    slot: "anytime",
    title,
    detail,
    audience: ["everyone"],
    critical: false,
    impact: {
      note,
      method: "No dependable household-scale measurement exists, so Smogline shows no number for this one.",
    },
  };
}

/** All indoor air hacks that apply to this home today. */
export function indoor(ctx: EngineContext): Recommendation[] {
  const poorDay = ctx.windows.cleanest !== null && isPoorOrWorse(ctx.windows.cleanest.category);
  const sealPct = ratioPct(INDOOR_RATIO.windowsClosed, INDOOR_RATIO.sealedGaps);
  const list: Recommendation[] = [ventilation(ctx), nightFilter(ctx)];
  if (poorDay || ctx.severe) {
    list.push({
      id: "indoor.seal_gaps",
      category: "indoor",
      slot: "anytime",
      title: "Seal window gaps with tape or a weather strip",
      detail:
        "Smoke leaks in through gaps even with windows shut. Paper tape on the worst gaps is enough for a smog week.",
      audience: ["everyone"],
      critical: false,
      impact: {
        doseReductionPct: sealPct,
        note: `Lowers indoor PM2.5 by about ${sealPct}% compared with leaky shut windows.`,
        method: `Indoor/outdoor ratio ${INDOOR_RATIO.windowsClosed} for leaky shut windows vs ${INDOOR_RATIO.sealedGaps} once gaps are sealed (assumption).`,
      },
    });
  }
  if (ctx.profile.home.cooksWith !== "biomass_coal") {
    list.push(
      noteOnly(
        "indoor.kitchen_exhaust",
        "Run the kitchen exhaust while cooking and for 10 minutes after",
        "Frying and tempering release fine smoke; the exhaust sends it outside instead of into the bedrooms.",
        "Cooking smoke is the biggest indoor source in most homes.",
      ),
    );
  }
  list.push(
    noteOnly(
      "indoor.wet_mop",
      "Wet-mop the floors instead of sweeping",
      "A broom throws settled dust back into the air; a damp mop keeps it on the cloth.",
      "Stops settled dust from being stirred back into the air.",
    ),
  );
  list.push(
    noteOnly(
      "indoor.plants_myth",
      "Don't count on houseplants to clean smog",
      "You would need hundreds of plants in one room to match a single filter. Put the money into a filter instead.",
      "Plants are nice, but they don't measurably lower PM2.5 at home scale.",
    ),
  );
  return list;
}
