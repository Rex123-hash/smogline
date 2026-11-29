import { describe, expect, it } from "vitest";
import { commute } from "@/lib/engine/commute";
import { health, sensitiveWho } from "@/lib/engine/health";
import { indoor, nightFilter, ventilation } from "@/lib/engine/indoor";
import { errands, moveActivity, outdoorWork, routines, schoolWalk } from "@/lib/engine/routines";
import { whoIsHome } from "@/lib/engine/rules";
import { homeSwaps, swaps } from "@/lib/engine/swaps";
import { contextFor, delhiDay, flatDay } from "../support/builders";

describe("routines", () => {
  it("moves the morning walk to the cleanest hour with the dose cut", () => {
    const walk = moveActivity(contextFor(delhiDay()), "morning_walk");
    expect(walk).toMatchObject({
      id: "routine.morning_walk_move",
      slot: { start: 14, end: 15 },
      impact: { doseReductionPct: 55 },
    });
  });

  it("does not move a walk when no slot is at least 15% cleaner", () => {
    expect(moveActivity(contextFor(flatDay(200)), "morning_walk")).toBeNull();
  });

  it("keeps play indoors on a Severe day", () => {
    const play = moveActivity(contextFor(flatDay(400), {}, { severe: true }), "evening_play");
    expect(play?.id).toBe("routine.evening_play_indoors");
    expect(play?.impact.doseReductionPct).toBe(30);
  });

  it("never moves the school walk; recommends N95s on a Poor morning", () => {
    const walk = schoolWalk(contextFor(delhiDay()));
    expect(walk).toMatchObject({ slot: { start: 7, end: 8 }, impact: { doseReductionPct: 60 } });
    expect(schoolWalk(contextFor(flatDay(40)))).toBeNull();
  });

  it("protects outdoor work and batches errands", () => {
    expect(outdoorWork(contextFor(delhiDay()))?.slot).toEqual({ start: 6, end: 9 });
    expect(outdoorWork(contextFor(flatDay(40)))).toBeNull();
    expect(errands(contextFor(delhiDay()))?.slot).toEqual({ start: 14, end: 16 });
    expect(errands(contextFor(flatDay(100)))).toBeNull();
  });

  it("only includes habits the household has, and the school walk only with children", () => {
    const none = routines(contextFor(delhiDay(), { outdoorHabits: [] }));
    expect(none.map((r) => r.id)).toEqual(["routine.errands_window"]);
    const noKids = routines(
      contextFor(delhiDay(), {
        outdoorHabits: ["school_walk", "outdoor_work", "evening_play"],
        members: { adults: 2, children: 0, elderly: 0 },
      }),
    );
    expect(noKids.map((r) => r.id)).toEqual([
      "routine.evening_play_move",
      "routine.outdoor_work_mask",
      "routine.errands_window",
    ]);
  });
});

describe("commute", () => {
  it.each([
    ["car", 40],
    ["two_wheeler", 60],
    ["walk_cycle", 60],
    ["bus", 60],
    ["metro", 60],
  ] as const)("%s commute advice cuts the dose by %s%%", (mode, pct) => {
    const rec = commute(contextFor(delhiDay(), { commute: { mode, distanceKm: 10, daysPerWeek: 5 } }));
    expect(rec?.impact.doseReductionPct).toBe(pct);
  });

  it("has nothing for working from home", () => {
    expect(commute(contextFor(delhiDay(), { commute: { mode: "wfh", distanceKm: 0, daysPerWeek: 0 } }))).toBeNull();
  });
});

describe("indoor hacks", () => {
  it("airs the house only when the cleanest window is 25% below the median", () => {
    expect(ventilation(contextFor(delhiDay())).id).toBe("indoor.ventilate_window");
    expect(ventilation(contextFor(flatDay(200))).id).toBe("indoor.keep_shut");
  });

  it("runs a purifier at night, or suggests a box-fan filter", () => {
    expect(
      nightFilter(contextFor(delhiDay(), { home: { hasPurifier: true, cooksWith: "lpg", heating: "none" } })).impact
        .doseReductionPct,
    ).toBe(50);
    expect(nightFilter(contextFor(delhiDay())).id).toBe("indoor.diy_filter");
  });

  it("adds gap sealing on poor days and skips the exhaust tip for biomass homes", () => {
    const ids = indoor(
      contextFor(delhiDay(), { home: { hasPurifier: false, cooksWith: "biomass_coal", heating: "none" } }),
    ).map((r) => r.id);
    expect(ids).toContain("indoor.seal_gaps");
    expect(ids).not.toContain("indoor.kitchen_exhaust");
    expect(indoor(contextFor(flatDay(20))).map((r) => r.id)).not.toContain("indoor.seal_gaps");
  });
});

describe("health", () => {
  it("adds the Severe-day protocol and indoor care for sensitive members", () => {
    const ids = health(
      contextFor(
        flatDay(400),
        { sensitive: { asthmaOrCopd: true, heartCondition: false, pregnancy: false } },
        { severe: true },
      ),
    ).map((r) => r.id);
    expect(ids).toEqual(["health.severe_protocol", "health.sensitive_indoors"]);
    expect(health(contextFor(delhiDay(), { members: { adults: 2, children: 0, elderly: 0 } }))).toEqual([]);
  });

  it("names who needs care, without names", () => {
    const ctx = contextFor(delhiDay(), { sensitive: { asthmaOrCopd: true, heartCondition: true, pregnancy: true } });
    expect(sensitiveWho(ctx)).toBe(
      "anyone with asthma or COPD, anyone with a heart condition, anyone pregnant and the elders",
    );
    expect(sensitiveWho(contextFor(delhiDay(), { members: { adults: 1, children: 0, elderly: 0 } }))).toBe("everyone");
    expect(whoIsHome(contextFor(delhiDay(), { members: { adults: 1, children: 1, elderly: 2 } }))).toBe(
      "your child and the elders at home",
    );
  });
});

describe("swaps", () => {
  it("car commuters get metro and carpool swaps with CO2 saved", () => {
    const list = swaps(contextFor(delhiDay(), { commute: { mode: "car", distanceKm: 14, daysPerWeek: 5 } }));
    expect(list.find((s) => s.id === "swap.car_to_metro")?.impact.co2SavedKgPerWeek).toBe(19.6);
    expect(list.find((s) => s.id === "swap.car_to_carpool")?.impact.co2SavedKgPerWeek).toBe(15.9);
  });

  it("two-wheeler riders get a metro swap; metro riders and home workers get none", () => {
    expect(
      swaps(contextFor(delhiDay(), { commute: { mode: "two_wheeler", distanceKm: 10, daysPerWeek: 5 } })).map(
        (s) => s.id,
      ),
    ).toContain("swap.two_wheeler_to_metro");
    expect(
      swaps(contextFor(delhiDay(), { commute: { mode: "metro", distanceKm: 10, daysPerWeek: 5 } })).some((s) =>
        s.id.includes("metro"),
      ),
    ).toBe(false);
  });

  it("home swaps follow fuel, heating and the Severe flag", () => {
    const ids = homeSwaps(
      contextFor(
        flatDay(400),
        { home: { hasPurifier: false, cooksWith: "biomass_coal", heating: "coal_wood" } },
        { severe: true },
      ),
    ).map((s) => s.id);
    expect(ids).toEqual([
      "swap.biomass_to_lpg",
      "swap.coal_heater",
      "swap.no_burning",
      "swap.coil_to_net",
      "swap.incense_off",
    ]);
  });
});
