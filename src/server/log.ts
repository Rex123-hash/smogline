import "server-only";

type LogValue = string | number | boolean | null;

/**
 * Writes one structured line for Cloud Logging. Only route names, codes, counts and timings are
 * ever logged: never questions, profiles, places or coordinates.
 */
export function log(event: string, fields: Record<string, LogValue> = {}): void {
  console.info(JSON.stringify({ severity: "INFO", event, ...fields }));
}
