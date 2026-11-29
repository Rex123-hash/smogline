import { INDOOR_RATIO } from "@/lib/engine/constants";
import { hourSpan, type Exposure } from "@/lib/engine/exposure";
import { doseRecommendation, MASK_RATIO } from "@/lib/engine/rules";
import type { EngineContext, Recommendation } from "@/lib/engine/types";
import { rangeLabel } from "@/lib/format";
import { hasSensitiveMember } from "@/lib/profile/schema";

/** Who needs extra care, in plain words and without names. */
export function sensitiveWho(ctx: EngineContext): string {
  const s = ctx.profile.sensitive;
  const parts = [
    s.asthmaOrCopd ? "anyone with asthma or COPD" : null,
    s.heartCondition ? "anyone with a heart condition" : null,
    s.pregnancy ? "anyone pregnant" : null,
    ctx.profile.members.elderly > 0 ? "the elders" : null,
  ].filter((p): p is string => p !== null);
  if (parts.length <= 1) return parts[0] ?? "everyone";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`;
}

/** Severe-day protocol: everyone in, windows shut, N95 for any trip out. */
export function severeProtocol(ctx: EngineContext): Recommendation | null {
  if (!ctx.severe) return null;
  const before: Exposure = { hours: hourSpan(9, 1), fraction: 1, ratio: 1, exertion: "light" };
  return doseRecommendation(
    ctx,
    {
      id: "health.severe_protocol",
      category: "health",
      slot: "anytime",
      title: "Severe day: stay in, windows shut, N95 for any trip out",
      detail:
        "Postpone outdoor exercise until the air drops below Severe. For a mask to work it must seal: pinch the nose clip and check for air leaking at the edges.",
      audience: ["everyone"],
      critical: true,
    },
    { before, after: { ...before, ratio: MASK_RATIO } },
    (pct) => `Each hour outside behind a sealed N95 means about ${pct}% less smoke breathed in.`,
    "Compared with an hour outdoors unmasked, at the same time of day.",
  );
}

/** Keep sensitive people indoors through the worst window, with their medicines at hand. */
export function sensitiveCare(ctx: EngineContext): Recommendation | null {
  const worst = ctx.windows.worst;
  if (worst === null || !hasSensitiveMember(ctx.profile)) return null;
  const before: Exposure = {
    hours: hourSpan(worst.start, worst.end - worst.start),
    fraction: 1,
    ratio: 1,
    exertion: "light",
  };
  return doseRecommendation(
    ctx,
    {
      id: "health.sensitive_indoors",
      category: "health",
      slot: { start: worst.start, end: worst.end },
      title: `Keep ${sensitiveWho(ctx)} indoors ${rangeLabel(worst.start, worst.end)}`,
      detail:
        "Keep prescribed medicines within reach and follow the doctor's plan. If breathing gets hard, see a doctor; in an emergency call 112.",
      audience: ["sensitive", "elderly"],
      critical: true,
    },
    { before, after: { ...before, ratio: INDOOR_RATIO.windowsClosed } },
    (pct) => `Staying in through the worst hours cuts their dose by about ${pct}%.`,
    `Worst 3-hour window ${worst.meanPm25} µg/m³ outdoors vs indoors with windows shut (ratio ${INDOOR_RATIO.windowsClosed}).`,
  );
}

/** Health-first recommendations, always ranked above everything else. */
export function health(ctx: EngineContext): Recommendation[] {
  return [severeProtocol(ctx), sensitiveCare(ctx)].filter((r): r is Recommendation => r !== null);
}
