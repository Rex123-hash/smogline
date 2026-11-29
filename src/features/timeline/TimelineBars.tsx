import { memo } from "react";
import type { DayWindows, TimelineHour } from "@/lib/engine/types";
import styles from "./Timeline.module.css";

/** Letter printed under each bar so the category never depends on colour alone. */
const LETTER: Record<string, string> = {
  good: "G",
  satisfactory: "S",
  moderate: "M",
  poor: "P",
  very_poor: "V",
  severe: "X",
};

const COLUMN = 40;
const HEIGHT = 180;
const PLOT = 140;
const SCALE_TOP = 400;
const WIDTH = COLUMN * 24;
/** India's 24-hour PM2.5 standard (NAAQS), drawn as a dashed reference line. */
const STANDARD_PM25 = 60;

const barHeight = (pm25: number | null) => (pm25 === null ? 4 : Math.max(4, Math.min(PLOT, (pm25 / SCALE_TOP) * PLOT)));

/** The drawn strip: one SVG of rects. Decorative for assistive tech; the buttons and table carry the data. */
function TimelineBarsImpl({
  hours,
  windows,
  nowLabel,
}: {
  hours: TimelineHour[];
  windows: DayWindows;
  nowLabel: string;
}) {
  const { cleanest, worst } = windows;
  const firstOpen = hours.findIndex((h) => !h.isPast);
  const nowHour = firstOpen > 0 ? firstOpen : null;
  const standardY = PLOT - barHeight(STANDARD_PM25);
  return (
    <svg
      className={styles.svg}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--ink)" strokeWidth="1.5" />
        </pattern>
      </defs>
      {hours
        .filter((h) => h.isInversion)
        .map((h) => (
          <rect
            key={`inv-${h.hour}`}
            x={h.hour * COLUMN}
            y={0}
            width={COLUMN}
            height={PLOT}
            fill="var(--rule)"
            opacity="0.5"
          />
        ))}
      {worst ? (
        <rect
          x={worst.start * COLUMN}
          y={0}
          width={(worst.end - worst.start) * COLUMN}
          height={PLOT}
          fill="url(#hatch)"
          opacity="0.25"
        />
      ) : null}
      {hours.map((h) => {
        const height = barHeight(h.pm25);
        return (
          <g key={h.hour} opacity={h.isPast ? 0.4 : 1}>
            <rect
              className={styles.bar}
              x={h.hour * COLUMN + 6}
              y={PLOT - height}
              width={COLUMN - 12}
              height={height}
              data-category={h.category ?? "unknown"}
            />
            <text x={h.hour * COLUMN + COLUMN / 2} y={PLOT + 16} textAnchor="middle" className={styles.letter}>
              {h.category ? LETTER[h.category] : "–"}
            </text>
            {h.hour % 3 === 0 ? (
              <text x={h.hour * COLUMN + COLUMN / 2} y={PLOT + 34} textAnchor="middle" className={styles.tick}>
                {h.hour === 0 ? "12a" : h.hour === 12 ? "12p" : h.hour < 12 ? `${h.hour}a` : `${h.hour - 12}p`}
              </text>
            ) : null}
          </g>
        );
      })}
      <line
        x1="0"
        x2={WIDTH}
        y1={standardY}
        y2={standardY}
        stroke="var(--ink)"
        strokeWidth="1"
        strokeDasharray="4 4"
        opacity="0.6"
      />
      {nowHour !== null ? (
        <g>
          <line x1={nowHour * COLUMN} x2={nowHour * COLUMN} y1={14} y2={PLOT} stroke="var(--accent)" strokeWidth="2" />
          <text x={nowHour * COLUMN + 4} y={24} className={styles.now}>
            {nowLabel}
          </text>
        </g>
      ) : null}
      {cleanest ? (
        <path
          d={`M${cleanest.start * COLUMN + 2} 6 v-4 h${(cleanest.end - cleanest.start) * COLUMN - 4} v4`}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
        />
      ) : null}
    </svg>
  );
}

export const TimelineBars = memo(TimelineBarsImpl);
