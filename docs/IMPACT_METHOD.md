# Impact method

Every number Smogline shows comes from tested code in `src/lib/engine/`. Gemini never computes a figure; the number guard (`src/server/gemini/guard.ts`) rejects any model sentence containing a number that was not in its input.

## Dose

```
inhaled dose (µg) = PM2.5 (µg/m³) × ratio × breathing rate (m³/h) × hours
```

- **ratio** is the PM2.5 breathed compared with outdoor air: 1 outdoors, 0.7 indoors with windows shut, 0.4 behind a worn N95, 0.6 in a car on recirculation.
- A recommendation is a _before_ and an _after_ exposure (`ExposureChange` in `src/lib/engine/exposure.ts`). Its impact is `1 − dose(after) / dose(before)`, rounded to a whole percent and clamped to 0–100.
- **Example:** a 1-hour brisk walk at 6 am (PM2.5 355) moved to 2 pm (PM2.5 160) is `1 − (160 × 1.6) / (355 × 1.6) = 55%` less smoke breathed in.

## Day total

The sidebar's "less PM2.5 breathed in today" adds one adult's whole indoor day (windows shut, resting at night, light activity by day) to both sides, then adds every daily recommendation's before and after doses. Counting the indoor hours on both sides makes the total conservative.

## CO2

```
weekly km = one-way distance × 2 × commuting days
CO2 saved = weekly km × (factor_from − factor_to / people sharing)
```

**Example:** 14 km by car, 5 days, switched to the metro: `140 × (0.17 − 0.03) = 19.6 kg CO2 a week`. A carpool of three saves `140 × 0.17 × 2/3 = 15.9 kg` for your share.

## Factors

| Factor                                                                    | Value                        | Basis                                                             |
| ------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------- |
| Breathing rate, rest / light / brisk                                      | 0.5 / 1.0 / 1.6 m³/h         | Approximate adult values, US EPA Exposure Factors Handbook ranges |
| Indoor/outdoor PM2.5, windows open / shut                                 | 1.0 / 0.7                    | Assumption                                                        |
| Shut with gaps sealed / DIY box-fan + MERV-13 / right-sized HEPA purifier | 0.6 / 0.5 / 0.35             | Assumptions                                                       |
| Car cabin, fresh air / recirculation                                      | 1.0 / 0.6                    | Assumption                                                        |
| Metro coach                                                               | 0.5                          | Assumption                                                        |
| N95 in daily use                                                          | 60% reduction                | Lab rating 95%; real-world fit leaks                              |
| CO2 per passenger-km, car / two-wheeler / bus / metro                     | 0.17 / 0.05 / 0.03 / 0.03 kg | Approximate Indian averages                                       |
| Commute speed, car / two-wheeler / bus / metro / walk-cycle               | 22 / 25 / 15 / 30 / 10 km/h  | Assumptions, used to turn distance into time outside              |

## Thresholds

| Rule                                                                    | Value                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Daytime search                                                          | 6 am to 10 pm                                                                  |
| Cleanest / worst window                                                 | 2 h / 3 h                                                                      |
| Move an activity only if the new slot is cleaner by                     | at least 15%                                                                   |
| Suggest airing only if the cleanest window is below the day's median by | at least 25%                                                                   |
| Inversion hours                                                         | 10 pm to 9 am                                                                  |
| Stubble season                                                          | 15 Oct to 30 Nov                                                               |
| Severe day                                                              | median or cleanest window Severe (PM2.5 above 250), or indicative AQI now 401+ |

## What is not modelled

Wet mopping, the kitchen exhaust, mosquito coils, incense and open burning have no dependable household-scale number, so Smogline describes their effect in words and says it shows no number. It never invents one.
