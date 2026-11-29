import "server-only";

const DEVANAGARI_ZERO = "०".codePointAt(0) ?? 0x0966;

/** Hindi answers may write digits in Devanagari (०–९); read them as 0–9 before checking. */
export function toAsciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String((d.codePointAt(0) ?? DEVANAGARI_ZERO) - DEVANAGARI_ZERO));
}

/** Every number written in a text, e.g. "PM2.5 of 310 at 2 pm" → [2.5, 310, 2]. Devanagari digits count. */
export function numbersIn(text: string): number[] {
  return (toAsciiDigits(text).match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/**
 * Numbers any answer may use: hours of the day, common durations in minutes, and the constants in
 * Smogline's own vocabulary (PM2.5, PM10, N95, 112).
 */
const ALWAYS_ALLOWED = [...Array.from({ length: 25 }, (_, i) => i), 2.5, 10, 13, 15, 20, 30, 45, 60, 95, 112];

/** A source number plus the ways a careful writer would round it (whole number, one decimal). */
function withRoundings(n: number): number[] {
  return [n, Math.round(n), Math.round(n * 10) / 10];
}

/** The set of numbers a model answer may contain: those in the input data (and their roundings) plus the always-allowed ones. */
export function allowedNumbers(...sources: unknown[]): Set<number> {
  return new Set([
    ...ALWAYS_ALLOWED,
    ...sources.flatMap((s) => numbersIn(typeof s === "string" ? s : JSON.stringify(s)).flatMap(withRoundings)),
  ]);
}

/**
 * True when every number in `text` came from the data Gemini was given (rounding allowed). This is how
 * Smogline keeps its promise that the model never makes up a figure: an answer that fails is not shown.
 */
export function usesOnlyKnownNumbers(text: string, allowed: ReadonlySet<number>): boolean {
  return numbersIn(text).every((n) => allowed.has(n));
}
