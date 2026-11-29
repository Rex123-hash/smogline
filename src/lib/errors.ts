/** Every expected failure in Smogline, with the HTTP status the API answers with. */
export const ERRORS = {
  BAD_INPUT: { status: 400, message: "Some details were missing or not valid." },
  FORBIDDEN_ORIGIN: { status: 403, message: "Only the Smogline app can call this." },
  NOT_FOUND: { status: 404, message: "We couldn't find that." },
  METHOD_NOT_ALLOWED: { status: 405, message: "That method is not allowed here." },
  TOO_LARGE: { status: 413, message: "That request is larger than Smogline accepts." },
  RATE_LIMITED: { status: 429, message: "Too many requests just now. Please wait a moment and try again." },
  UPSTREAM: { status: 502, message: "The air-quality service did not answer. Please try again in a minute." },
  AI_UNAVAILABLE: { status: 503, message: "The AI helper is busy right now. Your plan still works without it." },
} as const;

export type ErrorCode = keyof typeof ERRORS;

/**
 * The one error type Smogline throws on purpose. The message is fixed per code, so nothing
 * internal (stack traces, provider errors, user input) ever reaches the browser.
 */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly retryAfterSeconds?: number,
  ) {
    super(ERRORS[code].message);
    this.name = "AppError";
    this.status = ERRORS[code].status;
  }
}
