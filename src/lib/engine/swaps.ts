import { CARPOOL_SIZE, CO2_KG_PER_KM, VEHICLE_RATIO } from "@/lib/engine/constants";
import { commuteExposure } from "@/lib/engine/commute";
import { changePct, type ExposureChange } from "@/lib/engine/exposure";
import { co2Saved, weeklyCommuteKm } from "@/lib/engine/impact";
import type { EngineContext, Recommendation } from "@/lib/engine/types";

interface SwapSpec {
  id: string;
  from: string;
  to: string;
  title: string;
  detail: string;
  impact: Recommendation["impact"];
  exposure?: ExposureChange;
}

/** A sustainable-swap recommendation from its description. */
function swap({ id, from, to, title, detail, impact, exposure }: SwapSpec): Recommendation {
  const base: Recommendation = {
    id,
    category: "swap",
    slot: "anytime",
    title,
    detail,
    audience: ["everyone"],
    critical: false,
    impact,
    swap: { from, to },
  };
  return exposure ? { ...base, exposure } : base;
}

/** Commute swaps with CO2 saved per week and, where it changes, the commute dose. */
export function commuteSwaps(ctx: EngineContext): Recommendation[] {
  const { commute } = ctx.profile;
  const km = weeklyCommuteKm(commute);
  if (km === 0 || (commute.mode !== "car" && commute.mode !== "two_wheeler")) return [];
  const saved = co2Saved(commute, "metro");
  const change = {
    before: commuteExposure(ctx, VEHICLE_RATIO.busOrOpen),
    after: commuteExposure(ctx, VEHICLE_RATIO.metroCoach),
  };
  const pct = changePct(ctx.hours, change);
  const driving = commute.mode === "car";
  const list = [
    swap({
      id: `swap.${commute.mode}_to_metro`,
      from: `${driving ? "Driving" : "Riding"} ${commute.distanceKm} km`,
      to: "Metro or bus",
      title: `Take the metro instead of ${driving ? "driving" : "riding"}`,
      detail:
        "Fewer vehicles idling in traffic is the one change that cleans the air for the whole street, not just your family.",
      impact: {
        co2SavedKgPerWeek: saved,
        doseReductionPct: pct,
        note: `Saves about ${saved} kg CO2 a week, and about ${pct}% less smoke on the commute.`,
        method: `${km} km a week × (${CO2_KG_PER_KM[commute.mode]} − ${CO2_KG_PER_KM.metro}) kg CO2 per passenger-km, approximate Indian averages. Metro coach air assumed ${VEHICLE_RATIO.metroCoach} of outdoor.`,
      },
      exposure: change,
    }),
  ];
  if (driving) {
    const pooled = co2Saved(commute, "car", CARPOOL_SIZE);
    list.push(
      swap({
        id: "swap.car_to_carpool",
        from: "Driving alone",
        to: `Carpool of ${CARPOOL_SIZE}`,
        title: `Share the drive with ${CARPOOL_SIZE - 1} colleagues or neighbours`,
        detail: "Same car, same route, a third of the cars on the road.",
        impact: {
          co2SavedKgPerWeek: pooled,
          note: `Saves about ${pooled} kg CO2 a week for your share.`,
          method: `${km} km a week × ${CO2_KG_PER_KM.car} kg CO2/km, split between ${CARPOOL_SIZE} people.`,
        },
      }),
    );
  }
  return list;
}

const NOT_MODELLED = "Not modelled per household, so Smogline shows no number for this one.";

/** Home and neighbourhood swaps, each with the condition under which it applies. */
const HOME_SWAPS: { when: (ctx: EngineContext) => boolean; spec: SwapSpec }[] = [
  {
    when: (ctx) => ctx.profile.home.cooksWith === "biomass_coal",
    spec: {
      id: "swap.biomass_to_lpg",
      from: "Wood or coal stove",
      to: "LPG or induction",
      title: "Cook on LPG or induction instead of wood or coal",
      detail: "Solid-fuel smoke is released right where the family breathes, and it adds to the smog outside.",
      impact: { note: "Removes the largest smoke source inside the home.", method: NOT_MODELLED },
    },
  },
  {
    when: (ctx) => ctx.profile.home.heating === "coal_wood",
    spec: {
      id: "swap.coal_heater",
      from: "Coal or wood heater (angithi)",
      to: "Electric heater, closed room",
      title: "Switch the angithi for an electric heater",
      detail: "A coal or wood fire indoors fills a closed room with smoke and carbon monoxide.",
      impact: { note: "Removes a smoke source from the room people sleep in.", method: NOT_MODELLED },
    },
  },
  {
    when: () => true,
    spec: {
      id: "swap.no_burning",
      from: "Burning leaves or waste",
      to: "Compost, municipal pickup",
      title: "Compost leaves and waste instead of burning them",
      detail:
        "Open burning on one street is breathed by every home around it. Report fires on the CPCB Sameer app or your municipal helpline.",
      impact: { note: "Stops a local smoke source your neighbours breathe too.", method: NOT_MODELLED },
    },
  },
  {
    when: () => true,
    spec: {
      id: "swap.coil_to_net",
      from: "Mosquito coil",
      to: "Bed net or plug-in repellent",
      title: "Use a bed net instead of a mosquito coil",
      detail: "A burning coil releases fine smoke into the room all night, exactly when cold air traps it.",
      impact: { note: "Takes a night-long smoke source out of the bedroom.", method: NOT_MODELLED },
    },
  },
  {
    when: (ctx) => ctx.severe,
    spec: {
      id: "swap.incense_off",
      from: "Daily incense or dhoop",
      to: "A diya, or incense on festival days only",
      title: "Skip incense and dhoop until the air improves",
      detail: "On a Severe day the house is shut, so any smoke made inside stays inside.",
      impact: { note: "Keeps an extra smoke source out of a closed house.", method: NOT_MODELLED },
    },
  },
];

/** Home and neighbourhood swaps that apply to this household. */
export function homeSwaps(ctx: EngineContext): Recommendation[] {
  return HOME_SWAPS.filter((s) => s.when(ctx)).map((s) => swap(s.spec));
}

/** All sustainable swaps for this household. */
export function swaps(ctx: EngineContext): Recommendation[] {
  return [...commuteSwaps(ctx), ...homeSwaps(ctx)];
}
