import type { PlanResponse } from "@/lib/api/contracts";
import type { Recommendation } from "@/lib/engine/types";
import { hourLabel, rangeLabel } from "@/lib/format";
import { categoryKey, type Translate } from "@/lib/i18n";
import type { Language } from "@/lib/profile/schema";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML. Every value in the report goes through this, including Gemini's words. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
}

/** "smogline-plan-rohini-2026-11-30.html": a safe, readable download name. */
export function reportFileName(place: string, date: string): string {
  const slug =
    place
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "place";
  return `smogline-plan-${slug}-${date}.html`;
}

const STYLE = `body{font:15px/1.5 Georgia,serif;color:#1d1b18;background:#fff;max-width:760px;margin:24px auto;padding:0 16px}
h1{font-size:26px;margin:4px 0 8px}h2{font-size:17px;margin:24px 0 6px;padding-top:8px;border-top:1px solid #1d1b18;text-transform:uppercase;letter-spacing:.06em}
p{margin:4px 0}.muted{color:#5e5a52;font-size:13px}table{width:100%;border-collapse:collapse;font:13px/1.4 system-ui,sans-serif}
th,td{text-align:left;vertical-align:top;padding:4px 6px;border-top:1px solid #e2dcd0}.item{padding:6px 0;border-top:1px solid #e2dcd0}
.fig{font:600 15px ui-monospace,monospace;color:#3f7d4e}.glance{display:flex;gap:24px;flex-wrap:wrap;font:600 14px system-ui,sans-serif}
@page{size:A4;margin:12mm}`;

const p = (text: string, cls = "") => `<p${cls ? ` class="${cls}"` : ""}>${escapeHtml(text)}</p>`;

function itemHtml(r: Recommendation, data: PlanResponse, t: Translate): string {
  const words = data.narrative.items[r.id];
  const when = r.slot === "anytime" ? t("anytime") : rangeLabel(r.slot.start, r.slot.end);
  const pct = r.impact.doseReductionPct;
  const figure = pct === undefined ? "" : `<span class="fig">−${pct}% ${escapeHtml(t("lessDose"))}</span> `;
  return `<div class="item"><p><strong>${escapeHtml(when)} · ${escapeHtml(words?.title ?? r.title)}</strong></p>${p(words?.why ?? r.detail)}<p>${figure}${escapeHtml(r.impact.note)}</p>${p(`${t("howCalculated")}: ${r.impact.method}`, "muted")}</div>`;
}

function hoursTable(data: PlanResponse, t: Translate): string {
  const rows = data.plan.hours
    .map(
      (h) =>
        `<tr><td>${escapeHtml(hourLabel(h.hour))}</td><td>${h.pm25 ?? "–"}</td><td>${escapeHtml(t(categoryKey(h.category)))}</td></tr>`,
    )
    .join("");
  return `<table><thead><tr><th>Hour</th><th>PM2.5 (µg/m³)</th><th>${escapeHtml(t("legendTitle"))}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function section(title: string, ids: string[], data: PlanResponse, t: Translate): string {
  const items = ids
    .map((id) => data.plan.recommendations.find((r) => r.id === id))
    .filter((r): r is Recommendation => r !== undefined);
  return items.length === 0 ? "" : `<h2>${escapeHtml(title)}</h2>${items.map((r) => itemHtml(r, data, t)).join("")}`;
}

/**
 * The whole plan as one self-contained, printable HTML page: no scripts, no external files, every
 * value escaped. It is what "Export report" downloads, so a family or an RWA can keep, print or forward it.
 */
export function reportHtml(data: PlanResponse, t: Translate, language: Language, generatedAt: string): string {
  const { plan, narrative, place } = data;
  const { cleanest, worst } = plan.windows;
  const glance = [
    `${t("glanceNow")}: ${plan.aqiNow ?? "–"}`,
    `${t("glanceCleanest")}: ${cleanest ? rangeLabel(cleanest.start, cleanest.end) : "–"}`,
    `${t("glanceWorst")}: ${worst ? rangeLabel(worst.start, worst.end) : "–"}`,
    `${plan.totals.doseReductionPct}% ${t("lessDose")}`,
  ];
  const body = [
    p(`Smogline · ${place.name} · ${plan.date}`, "muted"),
    `<h1>${escapeHtml(narrative.headline)}</h1>`,
    p(narrative.summary),
    `<p class="glance">${glance.map(escapeHtml).join("<span>·</span>")}</p>`,
    p(`${t("protects")}: ${plan.totals.protects}`, "muted"),
    section(t("sectionHealth"), plan.sections.health, data, t),
    section(t("sectionRoutines"), plan.sections.routines, data, t),
    section(t("sectionIndoor"), plan.sections.indoor, data, t),
    section(t("sectionSwaps"), plan.sections.swaps, data, t),
    `<h2>${escapeHtml(t("timelineTitle"))}</h2>${hoursTable(data, t)}`,
    `<h2>&nbsp;</h2>${p(t("footer"), "muted")}${p(`${t("reportGenerated")}: ${generatedAt}`, "muted")}`,
  ];
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(`Smogline: ${place.name}, ${plan.date}`)}</title><style>${STYLE}</style></head><body>${body.join("")}</body></html>`;
}
