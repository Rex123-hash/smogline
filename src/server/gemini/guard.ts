import "server-only";

/** Devanagari digits (०–९): the prompt asks for 0–9, so any of these means the rule was ignored. */
const DEVANAGARI_DIGIT = /[०-९]/;

/** Every number written in a text, e.g. "PM2.5 of 310 at 2 pm" → [2.5, 310, 2]. */
export function numbersIn(text: string): number[] {
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Numbers any answer may use: hours of the day, and the constants in Smogline's own vocabulary. */
const ALWAYS_ALLOWED = [...Array.from({ length: 25 }, (_, i) => i), 2.5, 10, 13, 15, 20, 30, 95, 112];

/** The set of numbers a model answer may contain: those in the input data plus the always-allowed ones. */
export function allowedNumbers(...sources: unknown[]): Set<number> {
  return new Set([
    ...ALWAYS_ALLOWED,
    ...sources.flatMap((s) => numbersIn(typeof s === "string" ? s : JSON.stringify(s))),
  ]);
}

/**
 * True when every number in `text` came from the data Gemini was given. This is how Smogline
 * keeps its promise that the model never makes up a figure: an answer that fails is not shown.
 */
export function usesOnlyKnownNumbers(text: string, allowed: ReadonlySet<number>): boolean {
  return !DEVANAGARI_DIGIT.test(text) && numbersIn(text).every((n) => allowed.has(n));
}
