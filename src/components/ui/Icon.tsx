/** Hand-drawn 1.5 px line icons. Decorative only: every icon sits next to a text label. */
const PATHS = {
  pin: ["M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z", "M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
  people: [
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6",
    "M17 11.5a2.5 2.5 0 1 0 0-5",
    "M16.5 14.2c2.6.4 4.5 2.6 4.5 5.8",
  ],
  heart: ["M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"],
  route: [
    "M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5",
  ],
  home: ["M4 11l8-7 8 7v9H4z", "M10 20v-5h4v5"],
  leaf: ["M5 19C5 11 11 5 19 5c0 8-6 14-14 14z", "M5 19l8-8"],
  message: ["M4 5h16v11H9l-5 4z"],
  link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
  printer: ["M7 9V4h10v5", "M5 9h14v7H5z", "M8 14h8v6H8z"],
  clock: ["M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M12 8v4l3 2"],
  wind: ["M3 9h11a3 3 0 1 0-3-3", "M3 15h15a3 3 0 1 1-3 3"],
} as const;

export type IconName = keyof typeof PATHS;

/** A 20 px line icon in the current text colour, hidden from assistive technology. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: "none" }}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
