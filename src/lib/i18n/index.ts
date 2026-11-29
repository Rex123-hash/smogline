import type { AqiCategory } from "@/lib/air/naqi";
import { en, type MessageKey, type Messages } from "@/lib/i18n/en";
import { hi } from "@/lib/i18n/hi";
import type { Language } from "@/lib/profile/schema";

const DICTIONARIES: Record<Language, Messages> = { en, hi };

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

/** A translator for one language. `{name}` placeholders are filled from `values`. */
export function translator(language: Language): Translate {
  const dict = DICTIONARIES[language];
  return (key, values = {}) => dict[key].replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}

/** The message key for an AQI category label. */
export function categoryKey(category: AqiCategory | null): MessageKey {
  return category === null ? "cat_unknown" : `cat_${category}`;
}

export type { MessageKey, Messages };
