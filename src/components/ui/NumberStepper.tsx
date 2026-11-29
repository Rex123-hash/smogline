"use client";

import { useId } from "react";
import styles from "./controls.module.css";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
}

/** A labelled number field with large − and + buttons (44 px targets). */
export function NumberStepper({ label, value, min, max, onChange, decreaseLabel, increaseLabel }: Props) {
  const id = useId();
  const set = (next: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(next) ? next : min)));
  return (
    <div className={styles.stepper}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.stepperRow}>
        <button type="button" aria-label={decreaseLabel} disabled={value <= min} onClick={() => set(value - 1)}>
          −
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => set(e.currentTarget.valueAsNumber)}
        />
        <button type="button" aria-label={increaseLabel} disabled={value >= max} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}
