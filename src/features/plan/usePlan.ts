"use client";

import { useCallback, useEffect, useState } from "react";
import { postJson } from "@/lib/api/client";
import type { PlanRequest, PlanResponse } from "@/lib/api/contracts";
import type { PlanDayChoice } from "@/lib/engine/types";
import { COMMUNITY_PROFILE, type Language, type Profile } from "@/lib/profile/schema";
import { loadProfile } from "@/features/profile/storage";

export interface PlanParams {
  lat: number;
  lon: number;
  name: string;
  day: PlanDayChoice;
  community: boolean;
}

export type PlanState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: PlanResponse; profile: Profile; community: boolean };

/** The household to plan for: the saved profile, or the anonymous community profile for shared links. */
function profileFor(params: PlanParams, language: Language): { profile: Profile; community: boolean } {
  const saved = params.community ? null : loadProfile();
  return saved
    ? { profile: { ...saved, language }, community: false }
    : { profile: { ...COMMUNITY_PROFILE, language }, community: true };
}

/** Requests the plan whenever the place, day, view or language changes; aborts stale requests. */
export function usePlan(params: PlanParams, language: Language): { state: PlanState; retry: () => void } {
  const [state, setState] = useState<PlanState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const { lat, lon, name, day, community } = params;

  useEffect(() => {
    const controller = new AbortController();
    const chosen = profileFor({ lat, lon, name, day, community }, language);
    const body: PlanRequest = { lat, lon, placeName: name, day, profile: chosen.profile };
    // A new request starts from the loading state so the skeleton shows instead of a stale plan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ status: "loading" });
    postJson<PlanResponse>("/api/plan", body, controller.signal)
      .then((data) => setState({ status: "ready", data, ...chosen }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [lat, lon, name, day, community, language, attempt]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { state, retry };
}
