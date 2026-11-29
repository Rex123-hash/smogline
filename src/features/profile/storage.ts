import { placeSchema, type Place } from "@/lib/air/types";
import { profileSchema, type Profile } from "@/lib/profile/schema";

const PROFILE_KEY = "smogline.profile";
const PLACE_KEY = "smogline.place";

/** Reads a string from localStorage. Private windows and blocked storage simply return null. */
export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Writes a string to localStorage, ignoring storage that is full or blocked. */
export function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage is a convenience: the app works the same without it.
  }
}

function readJson<T>(key: string, parse: (value: unknown) => T | null): T | null {
  const raw = readStored(key);
  if (raw === null) return null;
  try {
    return parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The household profile saved in this browser, if it is still valid. It never leaves the browser except inside a plan request. */
export function loadProfile(): Profile | null {
  return readJson(PROFILE_KEY, (v) => profileSchema.safeParse(v).data ?? null);
}

export function saveProfile(profile: Profile): void {
  writeStored(PROFILE_KEY, JSON.stringify(profile));
}

/** The last place chosen in this browser. */
export function loadPlace(): Place | null {
  return readJson(PLACE_KEY, (v) => placeSchema.safeParse(v).data ?? null);
}

export function savePlace(place: Place): void {
  writeStored(PLACE_KEY, JSON.stringify(place));
}
