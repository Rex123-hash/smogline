/** "7 am", "12 pm", "2 pm", "12 am" for an hour of the day (0–24). */
export function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "am" : "pm";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
}

/** "1–3 pm" when both ends share am/pm, otherwise "11 am–1 pm". */
export function rangeLabel(start: number, end: number): string {
  const from = hourLabel(start);
  const to = hourLabel(end);
  const [fromNumber, fromSuffix] = from.split(" ");
  return fromSuffix === to.split(" ")[1] ? `${fromNumber ?? from}–${to}` : `${from}–${to}`;
}

/** Rounds to a whole number for display; Smogline never shows false precision. */
export function whole(value: number): number {
  return Math.round(value);
}

/** One decimal place, for kilograms of CO2. */
export function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
