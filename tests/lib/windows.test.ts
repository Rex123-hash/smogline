import { describe, expect, it } from "vitest";
import { candidateWindows, cleanestWindow, findWindows, meanPm25, medianPm25, worstWindow } from "@/lib/engine/windows";
import { delhiDay, flatDay, hoursFrom } from "../support/builders";

describe("findWindows", () => {
  it("finds the cleanest 2 h and worst 3 h daytime windows on a Delhi-like day", () => {
    const w = findWindows(delhiDay(), 0);
    expect(w.cleanest).toEqual({ start: 14, end: 16, meanPm25: 163, category: "very_poor" });
    expect(w.worst).toMatchObject({ start: 6, end: 9 });
    expect(w.medianPm25).toBe(313.5);
  });

  it("on a flat day picks the earliest window for both", () => {
    const w = findWindows(flatDay(100), 0);
    expect(w.cleanest?.start).toBe(6);
    expect(w.worst?.start).toBe(6);
    expect(w.cleanest?.category).toBe("poor");
  });

  it("finds a single clean spike-free hour pair on a spiky day", () => {
    const values = Array.from({ length: 24 }, (_, h) => (h === 11 || h === 12 ? 40 : 300));
    expect(findWindows(hoursFrom(values), 0).cleanest).toMatchObject({ start: 11, end: 13, meanPm25: 40 });
  });

  it("labels an all-Severe day as Severe everywhere", () => {
    const w = findWindows(flatDay(400), 0);
    expect(w.cleanest?.category).toBe("severe");
    expect(w.worst?.category).toBe("severe");
  });

  it("skips windows that include a missing hour", () => {
    const values: (number | null)[] = Array.from({ length: 24 }, () => 200);
    values[14] = null;
    values[15] = 20;
    values[16] = 20;
    expect(findWindows(hoursFrom(values), 0).cleanest).toMatchObject({ start: 15, end: 17 });
  });

  it("only looks ahead of the current hour, and returns null when nothing is left", () => {
    expect(findWindows(delhiDay(), 15).cleanest?.start).toBeGreaterThanOrEqual(15);
    const late = findWindows(delhiDay(), 21);
    expect(late.cleanest).toBeNull();
    expect(late.worst).toBeNull();
  });
});

describe("window helpers", () => {
  it("meanPm25 is null for a span with a gap or beyond the day", () => {
    const hours = hoursFrom([10, null, 30]);
    expect(meanPm25(hours, 0, 1)).toBe(10);
    expect(meanPm25(hours, 0, 2)).toBeNull();
    expect(meanPm25(hours, 2, 5)).toBeNull();
  });

  it("medianPm25 handles even counts and empty days", () => {
    expect(medianPm25(hoursFrom([10, 20, 30, 40]))).toBe(25);
    expect(medianPm25(hoursFrom([null, null]))).toBeNull();
  });

  it("cleanest and worst of no candidates are null", () => {
    expect(cleanestWindow([])).toBeNull();
    expect(worstWindow([])).toBeNull();
    expect(candidateWindows(flatDay(50), 2, 0, 6, 8)).toHaveLength(1);
  });
});
