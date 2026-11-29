"use client";

import { memo, useRef, useState, type KeyboardEvent } from "react";
import type { DayWindows, TimelineHour } from "@/lib/engine/types";
import { hourLabel, rangeLabel } from "@/lib/format";
import { categoryKey } from "@/lib/i18n";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { TimelineBars } from "@/features/timeline/TimelineBars";
import { TimelineKey } from "@/features/timeline/TimelineKey";
import { TimelineTable } from "@/features/timeline/TimelineTable";
import styles from "./Timeline.module.css";

interface Props {
  hours: TimelineHour[];
  windows: DayWindows;
}

/**
 * The signature element: 24 bars of PM2.5, coloured and lettered by CPCB category, with the
 * cleanest window bracketed, the worst hatched and inversion hours shaded. Keyboard users move
 * along the hours with the arrow keys (roving tabindex); each hour announces its value; a hidden
 * table carries the same data for screen readers.
 */
function TimelineImpl({ hours, windows }: Props) {
  const { t } = useLanguage();
  const firstOpen = Math.max(
    0,
    hours.findIndex((h) => !h.isPast),
  );
  const [active, setActive] = useState(firstOpen);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const describe = (h: TimelineHour) =>
    h.pm25 === null
      ? `${hourLabel(h.hour)}, ${t("cat_unknown")}`
      : `${hourLabel(h.hour)}, PM2.5 ${h.pm25}, ${t(categoryKey(h.category))}`;

  const move = (next: number) => {
    const index = (next + hours.length) % hours.length;
    setActive(index);
    buttons.current[index]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowRight: active + 1,
      ArrowLeft: active - 1,
      Home: 0,
      End: hours.length - 1,
    };
    const target = keys[e.key];
    if (target === undefined) return;
    e.preventDefault();
    move(target);
  };

  const focused = hours[active];
  const { cleanest, worst } = windows;
  return (
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>
        <h2>{t("timelineTitle")}</h2>
        <p className="muted">{t("timelineHelp")}</p>
      </figcaption>
      <div className={styles.scroller}>
        <div className={styles.strip}>
          <TimelineBars hours={hours} windows={windows} nowLabel={t("nowMarker")} />
          <div role="group" aria-label={t("timelineTitle")} className={styles.keys} onKeyDown={onKeyDown}>
            {hours.map((h, i) => (
              <button
                key={h.hour}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                tabIndex={i === active ? 0 : -1}
                aria-label={describe(h)}
                className={styles.key}
                onClick={() => setActive(i)}
                onFocus={() => setActive(i)}
              />
            ))}
          </div>
        </div>
      </div>
      <p className={styles.readout} aria-hidden="true">
        {focused ? describe(focused) : null}
      </p>
      <ul className={styles.legend}>
        {cleanest ? (
          <li>{`${t("cleanest")}: ${rangeLabel(cleanest.start, cleanest.end)} · PM2.5 ${cleanest.meanPm25}`}</li>
        ) : null}
        {worst ? <li>{`${t("worst")}: ${rangeLabel(worst.start, worst.end)} · PM2.5 ${worst.meanPm25}`}</li> : null}
        <li>{`${t("inversion")}: 10 pm–9 am`}</li>
      </ul>
      <TimelineKey t={t} />
      <TimelineTable hours={hours} caption={t("timelineTitle")} describeCategory={(h) => t(categoryKey(h.category))} />
    </figure>
  );
}

export const Timeline = memo(TimelineImpl);
