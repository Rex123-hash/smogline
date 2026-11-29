<div align="center">

# <img src="assets/readme/logo.svg" height="44" align="center" alt="" /> &nbsp;Smogline

### Breathe on schedule

**Smogline turns the smog forecast into a family timetable, and shows exactly how much cleaner air each choice buys you.**

**Because "the AQI is 400" doesn't tell a family when to open the windows, whether the school walk is safe, or if the metro is worth it.**

Smogline reads the 48-hour PM2.5 forecast for your exact place, finds the cleanest and dirtiest hours, and builds a plan for your household: low-emission routines, indoor air hacks and sustainable swaps, each with its measured impact. A tested TypeScript engine decides every time and computes every number. Gemini writes the plan in English or Hindi, fills the form from one sentence, and answers follow-up questions by calling that same engine as tools, so no figure is ever made up.

![Next.js](https://img.shields.io/badge/Next.js_16-1F4E79?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-1F4E79?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_strict-1F4E79?style=flat-square&logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_on_Vertex_AI-1F4E79?style=flat-square&logo=googlegemini&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Cloud_Run-1F4E79?style=flat-square&logo=googlecloud&logoColor=white)
![Unit tests](https://img.shields.io/badge/unit_tests-186_passing-3F7D4E?style=flat-square)
![E2E](https://img.shields.io/badge/Playwright-40_passing-3F7D4E?style=flat-square)
![Coverage](https://img.shields.io/badge/coverage-99.6%25_lines-3F7D4E?style=flat-square)
![axe](https://img.shields.io/badge/axe-0_violations-3F7D4E?style=flat-square)
[![CI](https://github.com/Rex123-hash/smogline/actions/workflows/ci.yml/badge.svg)](https://github.com/Rex123-hash/smogline/actions/workflows/ci.yml)

Built for **PromptWars Virtual Challenge 6**
Problem statement: _Urban Air Quality Assistant_

**[Live demo → smogline-199683411709.asia-south1.run.app](https://smogline-199683411709.asia-south1.run.app)**

<br />

<img src="assets/readme/preview.png" alt="Smogline plan for Rohini tomorrow: headline, AQI now 382 Very Poor, cleanest window 2–4 pm, worst window 7–10 pm, and the Overview, Your day, Swaps and Ask Smogline tabs" width="100%" />

</div>

| Production                                                             |                                     For |           Automated verification |                                 Accessibility |
| ---------------------------------------------------------------------- | --------------------------------------: | -------------------------------: | --------------------------------------------: |
| [Cloud Run, Mumbai](https://smogline-199683411709.asia-south1.run.app) | **Families · housing societies (RWAs)** | **186 unit + 40 browser checks** | **0 axe violations · WCAG 2.2 AA · Hindi UI** |

**Deeper documents:** [Architecture](docs/ARCHITECTURE.md) · [Impact method](docs/IMPACT_METHOD.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Security policy](SECURITY.md)

**60-second judge path:** search **Rohini**, type _"We are four, my father-in-law has asthma, I drive 14 km to Gurugram"_ and press **Fill the form for me**, then **Make my plan** and switch to **Tomorrow**. Read the timeline on **Overview**, open **How we calculated this** on **Your day**, then ask _"Can the kids play outside at 5 pm, or is 3 pm better?"_ on **Ask Smogline** and see what it checked. Finish with **Export report**.

---

## <img src="assets/readme/overview.svg" height="22" align="center" alt="" /> &nbsp;What Smogline is

Every November the same questions come up in Delhi homes: _when is it safe to air the house? Is the school walk risky? Does switching to the metro actually matter?_ An AQI number answers none of them.

Smogline is built around one idea: **the day, hour by hour.** It turns a forecast into a timetable, then pins each recommendation to an hour on it:

| Step         | Who does it   | What happens                                                                                                                         |
| ------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Read**     | Code          | 48 hours of PM2.5, PM10 and NO2 for your exact point; an indicative CPCB AQI for every hour                                          |
| **Decide**   | Code          | The cleanest 2-hour and worst 3-hour windows; which habits move, which can't (the school walk), what to change at home, what to swap |
| **Measure**  | Code          | Every step gets a dose cut (PM2.5 × breathing rate × hours) or CO2 saved, with the working shown                                     |
| **Explain**  | Gemini        | A headline, a summary and a "why" for each step, written for this household, in English or Hindi                                     |
| **Converse** | Gemini + code | Follow-up questions answered by calling the engine's tools, so the numbers in the answer are computed, not guessed                   |

The rule that runs through all of it: **the model never invents a number.** A number guard rejects any figure Gemini writes that it wasn't given.

---

## <img src="assets/readme/brief.svg" height="22" align="center" alt="" /> &nbsp;The brief, met

**Challenge 6: a GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution, suggesting low-emission daily routines, indoor air quality hacks and sustainable alternatives tailored to their location and lifestyle, while clearly explaining the direct impact of their choices.**

| The brief asks for                       | How Smogline delivers it                                                                                                                                                                                  | Where                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **A GenAI-powered assistant**            | Gemini writes the personal plan, fills the household form from one sentence, and runs **Ask Smogline** with function calling over the engine (best window, compare two times, hourly air, commute switch) | `src/server/gemini/`                                   |
| **Families**                             | Household profile: adults, children, elders, asthma or COPD, heart condition, pregnancy, commute, cooking fuel, heating, purifier, outdoor habits. Health-critical steps rank first                       | `src/lib/profile/` · `src/lib/engine/rank.ts`          |
| **Communities**                          | A **community link** that carries only the place and day (never household data) and opens an anonymous society plan; **Export report** for the notice board                                               | `src/features/share/` · `src/lib/report.ts`            |
| **Severe winter smog**                   | Live 48-hour forecast; inversion hours (10 pm–9 am) shaded; stubble season (15 Oct–30 Nov) flagged; a Severe-day protocol; India's 24-hour PM2.5 standard drawn on the timeline                           | `src/lib/air/` · `src/lib/engine/day.ts` · `health.ts` |
| **Low-emission daily routines**          | Walks and play moved to the cleanest window, the school walk protected instead of moved, commute advice by mode, errands batched into one trip                                                            | `src/lib/engine/routines.ts` · `commute.ts`            |
| **Indoor air quality hacks**             | Air the house only when the cleanest window is 25% below the day's median; purifier at night or a DIY box-fan filter; seal gaps; kitchen exhaust; wet-mop; the houseplant myth                            | `src/lib/engine/indoor.ts`                             |
| **Sustainable alternatives**             | Car → metro, carpool, LPG or induction over wood and coal, electric over angithi, composting over burning (report on the CPCB Sameer app), nets over coils, no incense on Severe days                     | `src/lib/engine/swaps.ts`                              |
| **Tailored to location**                 | Place search across India or browser location, rounded to about 1 km; every number is for that point                                                                                                      | `src/lib/air/geocode.ts` · `src/lib/geo.ts`            |
| **Tailored to lifestyle**                | The profile decides which steps appear and their order: health first, then the biggest dose cut, then CO2                                                                                                 | `src/lib/engine/rank.ts`                               |
| **Clearly explaining the direct impact** | Every step shows a figure such as **−60% less PM2.5** or **−19.6 kg CO2 a week**, with **How we calculated this**; the day total sits on Overview                                                         | `src/lib/engine/exposure.ts` · `impact.ts`             |

---

## <img src="assets/readme/features.svg" height="22" align="center" alt="" /> &nbsp;Feature overview

**Start.** Search a place (or use your location), describe the household in one line and let Gemini fill the three-step form, or fill it yourself. Every field has a default, so a plan is one press away. A live preview shows the AQI right now.

**Overview.** The headline and a two-sentence summary from Gemini, the AQI now with its CPCB category, the cleanest and worst windows, and the signature **24-hour timeline**: one bar per hour, coloured and lettered by category, with the cleanest window bracketed, the worst hatched, inversion hours shaded and a **Now** marker. Below it, the three steps that matter most and the day in numbers.

**Your day.** The plan's steps, grouped as **For the people at risk**, **Low-emission routines** and **Indoor air hacks**, each with its time, a "why" for this household, a bold impact figure and the exact working.

**Swaps.** A ruled table of sustainable alternatives: _instead of_, _try_, and _what changes_ in kg CO2 a week and commute dose.

**Ask Smogline.** Follow-up questions in plain words. Gemini picks a calculation, the engine runs it, and the answer lists what was checked.

**Export report and share.** One click downloads the whole plan as a single self-contained page that opens anywhere and prints on A4. **Copy community link** shares the place and day only.

**Hindi.** Every label, button and message has a Hindi version, and Gemini writes the plan and answers in Hindi too.

### <img src="assets/readme/gallery.svg" height="18" align="center" alt="" /> &nbsp;Screens

| Start                                                                                                                                               | Overview                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="assets/readme/start.png" alt="Start screen: Where are you, Who's at home with a one-line description box, and the live AQI for Rohini" /> | <img src="assets/readme/overview.png" alt="Overview tab: 24-hour PM2.5 timeline with categories, Now marker and the standard line" /> |
| **Your day**                                                                                                                                        | **Swaps**                                                                                                                             |
| <img src="assets/readme/day.png" alt="Your day tab: health first, then low-emission routines, each with a bold impact figure" />                    | <img src="assets/readme/swaps.png" alt="Swaps tab: instead of, try, what changes, with kg CO2 saved a week" />                        |
| **Ask Smogline**                                                                                                                                    | **Exported report**                                                                                                                   |
| <img src="assets/readme/ask.png" alt="Ask tab: 3 pm is better, 101 µg versus 178 µg, Checked: Compared 5 pm with 3 pm" />                           | <img src="assets/readme/report.png" alt="The downloaded one-page report with every section and its working" />                        |
| **हिंदी**                                                                                                                                            |                                                                                                                                       |
| <img src="assets/readme/hindi.png" alt="The plan in Hindi, including Gemini's headline and summary" />                                              |                                                                                                                                       |

---

## <img src="assets/readme/different.svg" height="22" align="center" alt="" /> &nbsp;What makes it different

| Capability                               | What is behind it                                                                                                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The plan is a timetable, not a score** | Every step is pinned to an hour of the day, found from the forecast for that exact point (`src/lib/engine/windows.ts`)                                                             |
| **The model never invents a number**     | Gemini only sees numbers the engine computed; a guard rejects any sentence with a figure that wasn't in its input or a tool result (`src/server/gemini/guard.ts`)                  |
| **The assistant calls the engine**       | Ask Smogline uses Gemini function calling over four tested tools, and the UI lists each check it ran (`src/server/gemini/tools.ts`, `src/lib/engine/simulate.ts`)                  |
| **Impact you can audit**                 | One exposure model drives each step's figure, the day total and the tools, so the numbers always agree; every figure has its working one click away (`src/lib/engine/exposure.ts`) |
| **Real constraints, not ideal advice**   | The school walk never moves: on a Poor morning the plan protects it instead. Airing is suggested only when it truly helps (`routines.ts`, `indoor.ts`)                             |
| **Private by construction**              | The household profile stays in the browser. Coordinates are rounded to about 1 km. The community link and logs carry no personal data                                              |
| **Works when the AI doesn't**            | On a timeout, an error or a failed check, the engine's own words are used and the page says so. Nothing breaks                                                                     |

---

## <img src="assets/readme/boundary.svg" height="22" align="center" alt="" /> &nbsp;Where AI stops and code starts

| Call               | Gemini does                                                                                | Code does                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/plan`   | Writes the headline, a two-sentence summary and a "why" for every step, for this household | Fetches the forecast, finds the windows, chooses and ranks every step, computes every figure, then checks Gemini's words with the number guard |
| `POST /api/ask`    | Understands the question, decides which tool to call, then words the answer                | Validates the tool arguments, runs the calculation, caps the answer and rejects any number that didn't come from a tool                        |
| `POST /api/intake` | Turns one sentence into household fields                                                   | Validates every field against the profile schema; the user checks the form before anything is planned                                          |

**Models:** `gemini-3.5-flash-lite` on Vertex AI, with `gemini-3.5-flash` as the fallback; both are configurable. Prompts are versioned in `src/server/gemini/prompts.ts`, and the version is part of every cache key.

---

## <img src="assets/readme/architecture.svg" height="22" align="center" alt="" /> &nbsp;How it works

The life of one plan, from a place name to a timetable.

```text
          "Rohini" + "2 adults, 2 kids, grandfather with asthma, car 14 km"
                                      │
                                      ▼
        ╭──────────────────────────────────────────────────────╮
        │  START                          features/location    │
        │  place search · use my location · one-line intake    │
        │  profile kept in this browser only                   │
        ╰───────────────────────────┬──────────────────────────╯
                                    ▼
        ╭──────────────────────────────────────────────────────╮
        │  POST /api/plan              Cloud Run · Next.js 16  │
        │  origin → rate limit → 4 KB body → Zod .strict()     │
        ╰───────────────────────────┬──────────────────────────╯
                                    ▼
        ╭──────────────────────────────────────────────────────╮
        │  AIR DATA                               server/air   │
        │  Open-Meteo 48 h PM2.5 · PM10 · NO2                  │
        │  cached 15 min per ~1 km cell, single-flight         │
        ╰───────────────────────────┬──────────────────────────╯
                                    ▼
        ╭──────────────────────────────────────────────────────╮
        │  ENGINE                    lib/engine · pure, tested │
        │  windows → routines · commute · indoor · health      │
        │  → swaps → exposure & impact → rank → sections       │
        ╰───────────────────────────┬──────────────────────────╯
                                    ▼
        ╭──────────────────────────────────────────────────────╮
        │  GEMINI ON VERTEX AI           keyless · JSON schema │
        │  headline · summary · a "why" for every step         │
        ╰───────────────────────────┬──────────────────────────╯
                                    ▼
        ╭──────────────────────────────────────────────────────╮
        │  NUMBER GUARD                   server/gemini/guard  │
        │  any figure not in the input? → engine's own words   │
        ╰───────────────────────────┬──────────────────────────╯
                                    │
             ╭──────────────┬───────┴──────┬──────────────╮
             ▼              ▼              ▼              ▼
       ╭──────────╮   ╭──────────╮   ╭──────────╮   ╭──────────╮
       │ OVERVIEW │   │ YOUR DAY │   │  SWAPS   │   │   ASK    │
       │ timeline │   │ steps +  │   │ CO2 and  │   │ tools on │
       │ top 3    │   │ impact   │   │ dose     │   │ demand   │
       ╰──────────╯   ╰──────────╯   ╰──────────╯   ╰──────────╯
```

`src/lib` is pure TypeScript with no React, Next.js, network or storage, and the engine never reads the clock (`now` is passed in). Both rules are enforced by ESLint. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## <img src="assets/readme/ask.svg" height="22" align="center" alt="" /> &nbsp;How Ask Smogline answers

```text
   "Can the kids play outside at 5 pm, or is 3 pm better?"
                              │
                              ▼
        ╭─────────────────────────────────────────────╮
        │  Gemini reads the question and the plan     │
        │  context, and asks for a tool               │
        ╰──────────────────────┬──────────────────────╯
                               ▼
        ╭─────────────────────────────────────────────╮
        │  compare_times(play, 1 h, 17:00, 15:00)     │───►  Zod checks the arguments
        ╰──────────────────────┬──────────────────────╯
                               ▼
        ╭─────────────────────────────────────────────╮
        │  ENGINE   dose at 5 pm = 178 µg             │
        │           dose at 3 pm = 101 µg   (−43%)    │
        ╰──────────────────────┬──────────────────────╯
                               ▼
        ╭─────────────────────────────────────────────╮
        │  Gemini words the answer from those numbers │      up to 3 tool rounds
        ╰──────────────────────┬──────────────────────╯
                               ▼
        ╭─────────────────────────────────────────────╮
        │  NUMBER GUARD  ·  1,200-character cap       │
        ╰──────────────────────┬──────────────────────╯
                               ▼
   "3 pm is better: 101 µg against 178 µg, 43% less."
   Checked: Compared 5 pm with 3 pm
```

| Tool             | What the engine computes                                             |
| ---------------- | -------------------------------------------------------------------- |
| `hourly_air`     | PM2.5 and CPCB category for each hour in a span                      |
| `best_window`    | The cleanest stretch of a given length, optionally between two hours |
| `compare_times`  | The dose of the same activity at two start times, and the difference |
| `commute_switch` | CO2 saved a week and the change in commute dose for another mode     |

---

## <img src="assets/readme/guard.svg" height="22" align="center" alt="" /> &nbsp;The number guard

Every sentence Gemini writes passes this check before anyone sees it (`src/server/gemini/guard.ts`):

```text
   Gemini wrote:  "Moving the walk to 2 pm cuts its dose by about 55%."
                                      │
                    numbers in the sentence:  2 · 55
                                      │
              ┌───────────────────────┴───────────────────────┐
              ▼                                               ▼
   was each number in the data             any Devanagari digits or
   Gemini was given, or a tool result?     figures from nowhere?
              │                                               │
              └────────── all fine ──► the sentence is shown
                          any fail ──► the engine's own sentence is shown instead
```

A test feeds it _"It is 87% safer"_ with no 87 anywhere in the data, and confirms the rule-written answer replaces it.

---

## <img src="assets/readme/impact.svg" height="22" align="center" alt="" /> &nbsp;How impact is calculated

```text
   inhaled dose (µg) = PM2.5 (µg/m³) × ratio to outdoor air × breathing rate (m³/h) × hours

   a step's impact   = 1 − dose(after) ÷ dose(before)          rounded to a whole percent
   CO2 saved a week  = one-way km × 2 × days × (factor_from − factor_to)
```

| Example                                    | Before                     | After                      | Shown as                |
| ------------------------------------------ | -------------------------- | -------------------------- | ----------------------- |
| Move a 1-hour brisk walk from 6 am to 2 pm | 355 µg/m³ × 1.6 m³/h × 1 h | 160 µg/m³ × 1.6 m³/h × 1 h | **−55% less PM2.5**     |
| School walk with a well-fitted N95         | ratio 1.0                  | ratio 0.4                  | **−60% less PM2.5**     |
| Drive 14 km, 5 days → metro                | 140 km × 0.17 kg           | 140 km × 0.03 kg           | **−19.6 kg CO2 a week** |

| Factor                                                         | Value                        | Basis                                           |
| -------------------------------------------------------------- | ---------------------------- | ----------------------------------------------- |
| Breathing rate: rest · light · brisk                           | 0.5 · 1.0 · 1.6 m³/h         | US EPA Exposure Factors Handbook ranges         |
| Indoor/outdoor PM2.5: open · shut · sealed · DIY filter · HEPA | 1.0 · 0.7 · 0.6 · 0.5 · 0.35 | Assumptions, labelled as estimates              |
| Car cabin: fresh air · recirculation; metro coach              | 1.0 · 0.6; 0.5               | Assumptions                                     |
| N95 in daily use                                               | 60% less                     | Lab rating 95%, allowing for leaks at the edges |
| CO2 per passenger-km: car · two-wheeler · bus · metro          | 0.17 · 0.05 · 0.03 · 0.03 kg | Approximate Indian averages                     |

The day total adds the indoor hours unchanged to both sides, which keeps it conservative. Steps with no dependable household number (wet-mopping, the kitchen exhaust) say so instead of guessing. Full table in [docs/IMPACT_METHOD.md](docs/IMPACT_METHOD.md).

---

## <img src="assets/readme/security.svg" height="22" align="center" alt="" /> &nbsp;Security and privacy

| Control                  | Implementation                                                                                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No API keys anywhere** | Cloud Run runs as a service account holding only `roles/aiplatform.user`; Vertex AI is called keyless. CI scans tracked files and the client bundle for secrets            |
| **Same-origin POSTs**    | Requests from other origins get 403 before any work is done; other methods get 405                                                                                         |
| **Rate limits**          | Per route (plan 10 per 10 min, ask 20, intake 10, search 30 per min) with 429 and Retry-After, keyed on the address Cloud Run appends, so a forged header can't dodge them |
| **Validation**           | A 4 KB body limit (8 KB for Ask) and Zod `.strict()` on every request, every tool argument and every model answer                                                          |
| **Headers**              | A per-request nonce CSP with `strict-dynamic` and `frame-ancestors 'none'`, HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP                                       |
| **Prompt injection**     | User text fenced in `<question>` tags with angle brackets removed; prompts treat all input as data; off-topic refusal; Gemini `safetySettings` on every call               |
| **Output safety**        | Model text is rendered as text only (no `dangerouslySetInnerHTML`); the exported report escapes every value and contains no scripts                                        |
| **Personal data**        | The profile never leaves the browser except inside a request; logs hold only route, status and duration; coordinates are rounded to about 1 km                             |

`npm audit` reports 0 vulnerabilities. The threat model is in [SECURITY.md](SECURITY.md).

## <img src="assets/readme/efficiency.svg" height="22" align="center" alt="" /> &nbsp;Efficiency

- Forecasts are cached for 15 minutes per ~1 km cell, places for 24 hours, and Gemini wording for 30 minutes, keyed by a SHA-256 of the input. All three caches are LRU with single-flight, so identical requests share one call.
- One Gemini call writes the whole plan. Ask runs at most three tool rounds.
- Search waits 300 ms after typing and cancels stale requests.
- The Ask panel's code is downloaded only when its tab is first opened.
- The timeline is one memoised SVG, and there is no chart, UI or CSS framework.
- Fonts are self-hosted and the Devanagari face isn't preloaded.
- Cloud Run in Mumbai, close to the users, scales to zero between uses.

---

## <img src="assets/readme/testing.svg" height="22" align="center" alt="" /> &nbsp;Verification

| Gate                                   | Result                                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Unit, server and component tests       | **186 passing** (Vitest + Testing Library)                                                                            |
| Coverage on `src/lib` and `src/server` | **99.6% lines · 90.3% branches · 99.3% functions**, gates (90 / 85 / 90) enforced in CI                               |
| Browser journeys                       | **40 passing** on desktop Chrome and a Pixel 7 (Playwright), against the production build with a recorded forecast    |
| Accessibility scan                     | **0 violations** (axe, WCAG 2.0 / 2.1 / 2.2 A and AA) on Start, every plan tab, How it works and Hindi                |
| Static checks                          | Strict TypeScript, `strictTypeChecked` ESLint with size, complexity and layer-boundary rules, zero warnings, Prettier |
| Supply chain                           | `npm audit --audit-level=high` in CI; secret scans on the repository and the client bundle                            |

```bash
npm run check          # lint, types, format, tests + coverage gates
npm run build && npm run test:e2e
```

What the tests cover:

- **Engine:** every CPCB breakpoint; flat, spiky, all-Severe and missing-hour days; the school-walk rule; working from home; ranking; and exact dose and CO2 outputs.
- **Routes:** 400, 413, 403, 429 with Retry-After, Gemini timeout or malformed JSON → fallback, Open-Meteo failure → 502, and the full tool loop.
- **Prompts:** an injection attempt stays inside the tags; the number guard catches invented and Devanagari digits.
- **Components:** tabs and timeline by keyboard, form steps and focus, language switch.
- **Browser:** "Use my location" when allowed and when blocked; the report download.

## <img src="assets/readme/accessibility.svg" height="22" align="center" alt="" /> &nbsp;Accessibility

- A skip link, landmarks, one h1 per page and visible focus.
- The plan tabs follow the WAI-ARIA tabs pattern (arrows, Home, End), and the timeline is a keyboard group that announces _"2 pm, PM2.5 160, Very Poor"_, with a table alternative.
- The AQI is never shown by colour alone: every bar carries a category letter and every hour a text label.
- Visible labels, errors linked with `aria-describedby`, and live regions for plan status and answers.
- 44 px targets, no horizontal scroll at 320 px, and `prefers-reduced-motion` respected.
- The full interface in Hindi with `<html lang>` switching.

Details in [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## <img src="assets/readme/design.svg" height="22" align="center" alt="" /> &nbsp;Design

"The weather page of a good newspaper": warm paper, ink, one navy accent, Source Serif headlines, IBM Plex for the interface and numbers, thin rules instead of boxes, and one strong data graphic. There are no gradients and no card grids, only two animations (the bars grow, the panels change), and nothing that looks generated.

---

## <img src="assets/readme/techstack.svg" height="22" align="center" alt="" /> &nbsp;Tech stack

| Layer          | Technology                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| **AI**         | **Gemini on Vertex AI** via `@google/genai`: JSON response schemas, function calling, a fallback model |
| **App**        | **Next.js 16** (App Router, standalone) · **React 19** · **TypeScript** strict                         |
| **Styling**    | CSS Modules on design tokens; hand-drawn SVG; no UI or chart library                                   |
| **Validation** | **Zod 4**, one schema per contract, types derived from it                                              |
| **Data**       | **Open-Meteo** Air Quality and Geocoding APIs (no key)                                                 |
| **Testing**    | **Vitest** with coverage gates · **Testing Library** · **Playwright** with **axe-core**                |
| **Quality**    | ESLint `strictTypeChecked` · Prettier · GitHub Actions                                                 |
| **Hosting**    | **Cloud Run** (asia-south1), built by **Cloud Build** from the Dockerfile                              |

## <img src="assets/readme/cloud.svg" height="22" align="center" alt="" /> &nbsp;Google services

| Service                                   | Used for                                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Gemini on Vertex AI**                   | Plan wording in English or Hindi, the one-line household intake, and Ask Smogline's function calling |
| **Cloud Run**                             | The Next.js server, as a least-privilege service account, scaling to zero                            |
| **Cloud Build** and **Artifact Registry** | Building and storing the container from the Dockerfile                                               |
| **Cloud Logging**                         | One JSON line per request: route, status and duration, never user or model text                      |

---

## <img src="assets/readme/setup.svg" height="22" align="center" alt="" /> &nbsp;Setup and local development

Requires **Node.js 22.12+**.

```bash
git clone https://github.com/Rex123-hash/smogline.git
cd smogline
npm ci
npm run dev          # AI is off by default; forecasts, plans and every number still work
```

To use Gemini locally, sign in with Application Default Credentials and set three variables (see [.env.example](.env.example)):

```bash
gcloud auth application-default login
```

```env
AI_ENABLED=true
GOOGLE_CLOUD_PROJECT=your-project-id
GEMINI_MODEL=gemini-3.5-flash-lite
```

`DATA_MODE=fixture` runs the whole app offline on a recorded Delhi November forecast, which is what the browser tests use.

## <img src="assets/readme/structure.svg" height="22" align="center" alt="" /> &nbsp;Project structure

```text
smogline/
├── src/
│   ├── app/                          routes (Next.js App Router)
│   │   ├── page.tsx                  start: place, household, one-line intake
│   │   ├── plan/                     the plan: Overview · Your day · Swaps · Ask
│   │   ├── about/                    how the numbers are worked out
│   │   └── api/
│   │       ├── plan/                 forecast → engine → Gemini wording
│   │       ├── ask/                  follow-up questions with tools
│   │       ├── intake/               one sentence → household fields
│   │       ├── geocode/ · air/       place search · AQI right now
│   │       └── health/               readiness
│   ├── lib/                          pure TypeScript, no framework, no I/O in the engine
│   │   ├── air/                      Open-Meteo clients, CPCB AQI
│   │   ├── engine/                   windows · routines · commute · indoor · health
│   │   │                             swaps · exposure · impact · rank · simulate
│   │   ├── profile/                  household schema, community profile
│   │   ├── i18n/                     English and Hindi interface text
│   │   └── report.ts                 the one-page export, every value escaped
│   ├── server/
│   │   ├── gemini/                   client · prompts · tools · ask · narrate · guard
│   │   ├── routes/                   handlers with injectable dependencies
│   │   └── http.ts · rateLimit.ts · cache.ts · env.ts · air.ts
│   ├── features/                     one folder per part of the screen
│   ├── components/ui/                steppers, segmented controls, icons
│   └── proxy.ts                      CSP nonce per request
├── tests/                            engine, server and component tests
├── e2e/                              Playwright journeys with axe
├── docs/                             architecture, impact method, accessibility
├── assets/readme/                    images for this README
└── Dockerfile                        standalone Next.js image for Cloud Run, non-root
```

## <img src="assets/readme/api.svg" height="22" align="center" alt="" /> &nbsp;API reference

| Method | Endpoint             | Description                                                                |
| ------ | -------------------- | -------------------------------------------------------------------------- |
| `GET`  | `/api/geocode?q=`    | Up to five Indian places for a search                                      |
| `GET`  | `/api/air?lat=&lon=` | The indicative AQI right now for a point                                   |
| `POST` | `/api/plan`          | Place, day and household → the full plan with impact and Gemini's wording  |
| `POST` | `/api/ask`           | A question and its plan context → an answer, the checks run and follow-ups |
| `POST` | `/api/intake`        | One sentence → household fields to confirm                                 |
| `GET`  | `/api/health`        | Readiness; never exposes configuration                                     |

---

## <img src="assets/readme/demo.svg" height="22" align="center" alt="" /> &nbsp;Demo flow

1. **Place.** Search **Rohini** and pick _Rohini, Delhi_. The live AQI appears on the right.
2. **Household.** Type _"We are 2 adults and 2 kids, my father-in-law is 72 with asthma, I drive 14 km to Gurugram"_ and press **Fill the form for me**. Check the three steps, then **Make my plan**.
3. **Overview.** Switch to **Tomorrow**. The timeline brackets the cleanest window and hatches the worst; the top three start with keeping the elder indoors through the worst hours.
4. **Your day.** Open **How we calculated this** on the school walk: an N95 cuts its dose by about 60%, because the walk can't move.
5. **Swaps.** The metro instead of the car saves about 19.6 kg CO2 a week.
6. **Ask.** _"Can the kids play outside at 5 pm, or is 3 pm better?"_ The answer gives both doses and shows _Checked: Compared 5 pm with 3 pm_.
7. **Share.** Press **Export report** for a one-page plan, or **Copy community link** for the society group. Switch to **हिंदी** to see the same plan in Hindi.

## <img src="assets/readme/limits.svg" height="22" align="center" alt="" /> &nbsp;Honest limits

- The forecast is a model (CAMS) for a grid cell, not a ground station, and it can read lower than CPCB monitors in Delhi winters. The UI says so.
- The AQI is hourly and indicative; CPCB's official index uses 24-hour averages.
- Indoor ratios, vehicle ratios, mask effectiveness and CO2 factors are approximate and labelled as estimates.
- Rate limits and caches are per instance (`--max-instances 2`); a larger deployment would use Redis.
- Smogline plans; it doesn't give medical advice. For breathing trouble see a doctor, and in an emergency call 112.

## <img src="assets/readme/roadmap.svg" height="22" align="center" alt="" /> &nbsp;Roadmap

- Blend CPCB ground-station readings with the model forecast where a station is close.
- A morning reminder with the day's cleanest window.
- Plans for schools and offices as well as homes.
- Weekly trends: how much smoke the family avoided this month.

---

<div align="center">

**Plan the day around the air, not the other way round.**

PromptWars Virtual Challenge 6 · Powered by Google Cloud and Gemini · [MIT License](LICENSE)

</div>
