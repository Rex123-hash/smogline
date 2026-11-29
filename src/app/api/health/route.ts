export const dynamic = "force-dynamic";

/** Liveness check for Cloud Run and the end-to-end test server. */
export function GET(): Response {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
