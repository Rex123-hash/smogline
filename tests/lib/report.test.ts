import { describe, expect, it } from "vitest";
import type { PlanResponse } from "@/lib/api/contracts";
import { buildPlan } from "@/lib/engine";
import { translator } from "@/lib/i18n";
import { DEFAULT_PROFILE } from "@/lib/profile/schema";
import { escapeHtml, reportFileName, reportHtml } from "@/lib/report";
import { delhiForecast, EARLY_MORNING } from "../support/builders";

const plan = buildPlan({ forecast: delhiForecast, profile: DEFAULT_PROFILE, now: EARLY_MORNING, day: "today" });
const data: PlanResponse = {
  place: { name: "Rohini", lat: 28.74, lon: 77.07 },
  generatedAt: EARLY_MORNING.toISOString(),
  plan,
  narrative: { headline: "Air the house at 2 pm", summary: "Mornings are worst.", items: {} },
  source: "fallback",
};

describe("exported report", () => {
  it("escapes HTML so no text can inject markup", () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')"> & co`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp; co",
    );
  });

  it("is one self-contained page with every section and the hour table, and no scripts", () => {
    const html = reportHtml(data, translator("en"), "en", "29 Nov 2026");
    expect(html.startsWith("<!doctype html>")).toBe(true);
    for (const heading of ["Low-emission routines", "Indoor air hacks", "Sustainable swaps", "PM2.5 hour by hour"]) {
      expect(html).toContain(heading);
    }
    expect(html).toContain("Air the house at 2 pm");
    expect(html).toContain("Generated: 29 Nov 2026");
    expect((html.match(/<tr>/g) ?? []).length).toBe(25);
    expect(html).not.toMatch(/<script|https?:\/\//);
  });

  it("escapes Gemini's words and switches language", () => {
    const hostile = { ...data, narrative: { ...data.narrative, headline: "<script>alert(1)</script>" } };
    const html = reportHtml(hostile, translator("hi"), "hi", "x");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain('<html lang="hi">');
    expect(html).toContain("कम धुएँ वाली दिनचर्या");
  });

  it("names the file after the place and date", () => {
    expect(reportFileName("Rohini, Delhi", "2026-11-30")).toBe("smogline-plan-rohini-delhi-2026-11-30.html");
    expect(reportFileName("रोहिणी", "2026-11-30")).toBe("smogline-plan-place-2026-11-30.html");
  });
});
