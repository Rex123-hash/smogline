"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/api/client";
import type { Place } from "@/lib/air/types";

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;

export type SearchStatus = "idle" | "loading" | "done" | "error";

/**
 * Place suggestions for a query: waits 300 ms after the last keystroke and cancels the previous
 * request, so fast typing never sends a burst of calls or shows stale results.
 */
export function usePlaceSearch(query: string, enabled: boolean): { places: Place[]; status: SearchStatus } {
  const [state, setState] = useState<{ places: Place[]; status: SearchStatus }>({ places: [], status: "idle" });

  useEffect(() => {
    const q = query.trim();
    if (!enabled || q.length < MIN_CHARS) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState((s) => ({ ...s, status: "loading" }));
      getJson<Place[]>(`/api/geocode?q=${encodeURIComponent(q)}`, controller.signal)
        .then((places) => setState({ places, status: "done" }))
        .catch((error: unknown) => {
          if (!(error instanceof DOMException && error.name === "AbortError"))
            setState({ places: [], status: "error" });
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);

  return enabled && query.trim().length >= MIN_CHARS ? state : { places: [], status: "idle" };
}
