import type { Metadata } from "next";
import Link from "next/link";
import { PM25_BREAKPOINTS } from "@/lib/air/naqi";
import {
  BREATHING_M3_PER_H,
  CO2_KG_PER_KM,
  INDOOR_RATIO,
  MASK_REAL_WORLD_REDUCTION,
  VEHICLE_RATIO,
} from "@/lib/engine/constants";
import styles from "./about.module.css";

export const metadata: Metadata = { title: "How Smogline works" };

const CATEGORY_NAMES = ["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe"];

/** Rows of the constants table, read from the same constants the engine uses, so this page can never drift from the code. */
const FACTORS: [string, string, string][] = [
  [
    "Breathing rate: rest / light / brisk",
    `${BREATHING_M3_PER_H.rest} / ${BREATHING_M3_PER_H.light} / ${BREATHING_M3_PER_H.brisk} m³/h`,
    "Approximate adult values from US EPA Exposure Factors Handbook ranges",
  ],
  [
    "Indoor/outdoor PM2.5: windows open / shut",
    `${INDOOR_RATIO.windowsOpen} / ${INDOOR_RATIO.windowsClosed}`,
    "Assumption",
  ],
  [
    "Indoor/outdoor PM2.5: shut + DIY box-fan filter / shut + HEPA purifier",
    `${INDOOR_RATIO.diyBoxFanFilter} / ${INDOOR_RATIO.closedWithPurifier}`,
    "Assumption, right-sized purifier, door shut",
  ],
  [
    "Car cabin: fresh air / recirculation",
    `${VEHICLE_RATIO.carFreshAir} / ${VEHICLE_RATIO.carRecirculation} × outdoor`,
    "Assumption",
  ],
  ["Metro coach", `${VEHICLE_RATIO.metroCoach} × outdoor`, "Assumption"],
  [
    "N95 in daily use",
    `${MASK_REAL_WORLD_REDUCTION * 100}% less PM2.5 breathed`,
    "Lab rating is 95%; we allow for leaks at the edges",
  ],
  [
    "CO2 per passenger-km: car / two-wheeler / bus / metro",
    `${CO2_KG_PER_KM.car} / ${CO2_KG_PER_KM.two_wheeler} / ${CO2_KG_PER_KM.bus} / ${CO2_KG_PER_KM.metro} kg`,
    "Approximate Indian averages",
  ],
];

export default function AboutPage() {
  return (
    <article className={styles.article}>
      <h1>How Smogline works</h1>
      <p className={styles.lede}>
        Smogline reads the PM2.5 forecast for your exact location, finds the cleanest and dirtiest hours of the day, and
        builds a plan for your household. Tested code makes every decision and computes every number. Gemini only
        explains the plan in plain words and answers your follow-up questions using the same tested calculations.
      </p>

      <h2>Where the data comes from</h2>
      <p>
        Hourly PM2.5, PM10 and NO2 for the next 48 hours come from the Open-Meteo Air Quality API, which serves the
        European CAMS atmospheric model. This is a model forecast for a grid cell, not a reading from a ground station,
        so it can differ from your nearest CPCB monitor, especially in Delhi winters. Place search uses Open-Meteo
        Geocoding. Your location is rounded to about 1 km before it is used.
      </p>

      <h2>The AQI shown</h2>
      <p>
        Smogline converts concentrations to the Indian National AQI (CPCB method) by linear interpolation between
        breakpoints and takes the larger of the PM2.5 and PM10 sub-indices. The official index uses 24-hour averages, so
        we call ours an &ldquo;indicative AQI (CPCB method, hourly)&rdquo;.
      </p>
      <table className={styles.table}>
        <caption>PM2.5 breakpoints (µg/m³)</caption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">PM2.5</th>
            <th scope="col">AQI</th>
          </tr>
        </thead>
        <tbody>
          {PM25_BREAKPOINTS.map(([cLow, cHigh, iLow, iHigh], i) => (
            <tr key={cLow}>
              <th scope="row">{CATEGORY_NAMES[i]}</th>
              <td>{i === PM25_BREAKPOINTS.length - 1 ? `${cLow}+` : `${cLow}–${cHigh}`}</td>
              <td>{`${iLow}–${iHigh}`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 id="impact">How impact is calculated</h2>
      <p>
        <strong>Inhaled dose (µg) = PM2.5 (µg/m³) × breathing rate (m³/h) × hours.</strong> Each recommendation compares
        the dose before and after the change, for example the same one-hour brisk walk at 6 am and at 2 pm. The day
        total adds your indoor hours unchanged to both sides, which keeps it conservative. CO2 savings use kilometres
        per week (one-way distance × 2 × days) times the factors below. Figures are rounded to whole numbers and
        labelled as estimates.
      </p>
      <table className={styles.table}>
        <caption>Factors used</caption>
        <thead>
          <tr>
            <th scope="col">Factor</th>
            <th scope="col">Value</th>
            <th scope="col">Basis</th>
          </tr>
        </thead>
        <tbody>
          {FACTORS.map(([name, value, basis]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{value}</td>
              <td>{basis}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Winter-smog rules</h2>
      <ul>
        <li>
          Clean and dirty windows are searched between 6 am and 10 pm. Airing the house is suggested only when the
          cleanest window is at least 25% below the day&apos;s median.
        </li>
        <li>10 pm to 9 am are marked as inversion hours, when cold air traps smoke near the ground.</li>
        <li>15 October to 30 November is flagged as stubble-burning season.</li>
        <li>On a Severe day: stay in, keep windows shut, N95 for any trip out, postpone outdoor exercise.</li>
        <li>
          The school walk is never moved; on a Poor or worse morning Smogline suggests masks and a quieter lane instead.
        </li>
      </ul>

      <h2>Limits</h2>
      <p>
        These are estimates for planning, not medical advice. If someone has trouble breathing, see a doctor; in an
        emergency call 112.
      </p>

      <h2>Privacy</h2>
      <p>
        Your household answers stay in this browser. They are sent with each plan request and never stored or logged on
        the server. A copied community link carries only the place and the day.
      </p>
      <p>
        <Link href="/">Make a plan</Link>
      </p>
    </article>
  );
}
