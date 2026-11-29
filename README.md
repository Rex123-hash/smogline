# Smogline

**Smogline turns the smog forecast into a family timetable, and shows exactly how much cleaner air each choice buys you.**

[![CI](https://github.com/Rex123-hash/smogline/actions/workflows/ci.yml/badge.svg)](https://github.com/Rex123-hash/smogline/actions/workflows/ci.yml)

Live: **https://smogline-199683411709.asia-south1.run.app** · Challenge 6, Urban Air Quality Assistant · PromptWars Virtual

![Smogline plan for Rohini: headline, the 24-hour PM2.5 timeline with the cleanest window bracketed and the worst hatched](docs/screenshots/plan.webp)

## Evaluation quick map

| Area                        | Where to look                                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Problem statement alignment | [How Smogline answers the brief](#how-smogline-answers-the-brief), `src/lib/engine/`, `src/server/gemini/`                                                                                                                                                 |
| Code quality                | Pure engine in `src/lib/engine/` (no I/O, `now` passed in, lint-enforced), Zod types as the single source of truth, `eslint.config.mjs` (strict type-checked, layer boundaries, size and complexity limits)                                                |
| Security                    | No API key anywhere (Vertex AI with the Cloud Run service account), `src/proxy.ts` nonce CSP, `next.config.ts` headers, `src/server/http.ts` origin check, body limit, `src/server/rateLimit.ts`, `src/server/gemini/guard.ts`, [SECURITY.md](SECURITY.md) |
| Efficiency                  | `src/server/cache.ts` (TTL + LRU + single-flight), one Gemini call per plan, debounced and abortable search, Ask drawer loaded on demand, no chart or UI library                                                                                           |
| Testing                     | 177 unit, server and component tests (99% lines, 91% branches, gates in `vitest.config.mts`), 28 Playwright end-to-end and axe runs, CI in `.github/workflows/ci.yml`                                                                                      |
| Accessibility               | WCAG 2.2 AA: axe on every page with zero violations, keyboard timeline with a table alternative, focus-trapped drawer, full Hindi UI, [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md)                                                                       |

## Chosen vertical

**Urban Air Quality Assistant (Challenge 6).** _Create a GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution. The application should suggest low-emission daily routines, indoor air quality hacks, and sustainable alternatives tailored to their location and lifestyle, while clearly explaining the direct impact of their choices._

**Persona: Neha, 38, Rohini (Delhi).** Two children (6 and 11), a 72-year-old father-in-law with asthma, a 14 km drive to Gurugram, and a 1 km school walk. Every November the AQI crosses 400. She doesn't know when it is safe to air the house, whether the school walk is risky, or whether the metro is worth it. She wants a plan for tomorrow she can follow in two minutes, with reasons she trusts.

**Secondary persona:** a resident welfare association (RWA) volunteer who shares and prints a community plan for the society.

## How Smogline answers the brief

| The brief asks for                         | What Smogline does                                                                                                                                                                                                  | Code                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A GenAI-powered assistant                  | Gemini writes the personal plan, fills the household form from one sentence, and answers follow-ups in **Ask Smogline** by calling the engine as tools (best window, compare two times, hourly air, commute switch) | `src/server/gemini/`                                                     |
| Families                                   | Household profile: adults, children, elders, asthma/COPD, heart condition, pregnancy, commute, cooking fuel, heating, purifier, outdoor habits                                                                      | `src/lib/profile/`, `src/features/profile/`                              |
| Communities                                | Copyable **community link** that carries only place and day (no household data) and opens an anonymous society plan; a one-page **print** layout for notice boards                                                  | `src/features/share/`, `src/lib/profile/schema.ts` (`COMMUNITY_PROFILE`) |
| Severe winter smog and urban air pollution | Live 48-hour PM2.5/PM10/NO2 for the exact point; winter inversion hours (10 pm–9 am); stubble-season flag (15 Oct–30 Nov); Severe-day protocol                                                                      | `src/lib/air/`, `src/lib/engine/day.ts`, `src/lib/engine/health.ts`      |
| Low-emission daily routines                | Walks and play moved to the cleanest window, the school walk protected (it never moves), commute advice by mode, errands batched into one trip                                                                      | `src/lib/engine/routines.ts`, `src/lib/engine/commute.ts`                |
| Indoor air quality hacks                   | Airing only when the cleanest window is 25% below the day's median, purifier at night or a DIY box-fan filter, sealing gaps, kitchen exhaust, wet mopping, the houseplant myth                                      | `src/lib/engine/indoor.ts`                                               |
| Sustainable alternatives                   | Car to metro, carpool, LPG/induction over wood or coal, electric over angithi, composting instead of burning (report on the CPCB Sameer app), nets instead of coils, no incense on Severe days                      | `src/lib/engine/swaps.ts`                                                |
| Tailored to location                       | Place search (India) or browser location, rounded to ~1 km; all data for that point                                                                                                                                 | `src/lib/air/geocode.ts`, `src/features/location/`                       |
| Tailored to lifestyle                      | The profile decides which items appear and their order: health-critical first, then the biggest dose cut, then CO2                                                                                                  | `src/lib/engine/rank.ts`                                                 |
| Clearly explaining the direct impact       | Every item has an impact line ("cuts the walk's PM2.5 dose by about 55%", "saves 19.6 kg CO2 a week") and a **How we calculated this** disclosure; the sidebar totals the day                                       | `src/lib/engine/exposure.ts`, `src/lib/engine/impact.ts`                 |

## Approach and logic

**Code decides and calculates; Gemini explains and converses.** A deterministic TypeScript engine chooses _what_ and _when_ and computes every number. Gemini turns that into warm, specific language, and in Ask Smogline it decides _which_ calculation to run. The numbers can't be made up, the engine is fully unit-tested, and the app still works if Gemini is down.

Three safeguards keep Gemini honest:

1. **Structured output, validated.** Plan wording and household intake come back as JSON against a schema derived from the Zod contract, then validated again with Zod.
2. **The number guard** (`src/server/gemini/guard.ts`). Every number in a Gemini answer must appear in the data it was given or in a tool result. An item that fails is replaced by the engine's own words, and an Ask answer that fails is replaced by facts from the plan.
3. **Tools instead of guesses.** Ask Smogline gives Gemini four functions backed by `src/lib/engine/simulate.ts`, so "Can the kids play at 5 or 3?" runs `compare_times` and answers with its dose figures. The UI lists what was checked ("Compared 5 pm with 3 pm").

**Decision rules** (all in `src/lib/engine/constants.ts`):

- Cleanest 2-hour and worst 3-hour windows, searched from 6 am to 10 pm and only ahead of the current hour.
- Activities move only if the new slot is at least 15% cleaner. On a Severe day they move indoors.
- The school walk stays between 7 and 9 am. On a Poor-or-worse morning the plan recommends N95s and a quieter lane instead.
- Airing the house is suggested only when the cleanest window is at least 25% below the day's median; otherwise "keep the windows shut".
- Severe day (median, cleanest window or current reading Severe): stay in, keep windows shut, N95 for any trip out, postpone exercise.
- Ranking: health-critical first, then the biggest dose cut, then the most CO2 saved. At most 8 daily items; the top 3 lead the page.

## How it works

```
Browser (React client components)
  │  GET /api/geocode   GET /api/air   POST /api/plan   POST /api/ask   POST /api/intake
  ▼
Next.js route handlers ── same-origin check ── rate limit ── 4–8 KB body limit ── Zod .strict()
  │
  ├─ src/server/air.ts ── Open-Meteo (cache 15 min per ~1 km cell, places 24 h, single-flight)
  │        ▼
  ├─ src/lib/engine (pure)  windows · routines · commute · indoor · health · swaps · rank · exposure
  │        ▼
  └─ src/server/gemini ── Vertex AI (service account, no key) ── JSON schema / tools ── Zod ── number guard
           │ on error or 8 s timeout → rule-written fallback (source: "fallback")
           ▼
      PlanResponse → timeline, sections, swaps, day in numbers
```

- **Data:** [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (CAMS model) for hourly PM2.5, PM10 and NO2, 48 hours, local time. [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) restricted to India.
- **AQI:** the CPCB National AQI sub-index by linear interpolation, the larger of PM2.5 and PM10, labelled _indicative (CPCB method, hourly)_ because the official index uses 24-hour averages (`src/lib/air/naqi.ts`).
- **Screens:** Start (`/`: place, AQI preview, one-line intake, 3-step form), Plan (`/plan`: masthead, timeline, top three, sections, swaps, day in numbers, Ask, share, print), How it works (`/about`).

## Impact method

Inhaled dose (µg) = PM2.5 (µg/m³) × breathing rate (m³/h) × hours. Each recommendation compares the dose before and after its change. The day total adds the indoor hours unchanged to both sides, which keeps it conservative. Full table: [docs/IMPACT_METHOD.md](docs/IMPACT_METHOD.md).

| Factor                                                         | Value                        | Basis                                                 |
| -------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------- |
| Breathing rate rest / light / brisk                            | 0.5 / 1.0 / 1.6 m³/h         | US EPA Exposure Factors Handbook ranges (approximate) |
| Indoor/outdoor PM2.5: open / shut / sealed / DIY filter / HEPA | 1.0 / 0.7 / 0.6 / 0.5 / 0.35 | Assumptions                                           |
| Car cabin fresh air / recirculation; metro coach               | 1.0 / 0.6; 0.5 × outdoor     | Assumptions                                           |
| N95 in daily use                                               | 60% less                     | Lab rating 95%, allowing for fit leaks                |
| CO2 per passenger-km: car / two-wheeler / bus / metro          | 0.17 / 0.05 / 0.03 / 0.03 kg | Approximate Indian averages                           |

## Assumptions and limits

- The forecast is a model (CAMS) for a grid cell, not a ground station; it can read lower than CPCB monitors in Delhi winters. The UI says so.
- The AQI is hourly and indicative; CPCB's official index uses 24-hour averages.
- Indoor/outdoor ratios, vehicle ratios, mask effectiveness and CO2 factors are approximate and labelled "estimate". A few hacks (wet mopping, kitchen exhaust) have no dependable household number, so none is shown.
- The rate limiter is in memory, so it is per Cloud Run instance (`--max-instances 2`). A larger deployment would use Redis (for example Upstash).
- Estimates for planning, not medical advice. For breathing trouble, see a doctor; in an emergency call 112.
- The household profile lives only in the browser (localStorage, wrapped in try/catch); it is sent with each request and never stored or logged on the server.

## Quality

### Security

- **No secrets exist:** Gemini runs on Vertex AI as the Cloud Run service account (`src/server/gemini/client.ts`); `.env*` is git-ignored, `.env.example` has no values, and CI scans tracked files and the client bundle for credentials (`scripts/scan-secrets.mjs`). Server code is fenced with `import "server-only"` and an ESLint boundary.
- **Headers:** a per-request nonce CSP with `strict-dynamic` and `frame-ancestors 'none'` (`src/proxy.ts`), plus HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options DENY and COOP (`next.config.ts`).
- **Input:** Zod `.strict()` on every body and query, a 4 KB body limit (8 KB for Ask), same-origin check on POST, 405 on other methods, and fixed error messages from one `toHttpError()` (`src/server/http.ts`).
- **Abuse:** sliding-window rate limits per route with 429 + Retry-After (`src/server/rateLimit.ts`), keyed on the client address Cloud Run appends (the last `x-forwarded-for` entry), so a forged header can't dodge them.
- **AI safety:** user text fenced in `<question>` tags with angle brackets stripped, system prompts that treat input as data, explicit `safetySettings`, schema-validated output, the number guard, a 1,200-character cap, and no `dangerouslySetInnerHTML` anywhere.
- **Privacy:** logs hold route, status and duration only; coordinates are rounded to ~1 km; share links carry no household data. `npm audit` reports 0 vulnerabilities. See [SECURITY.md](SECURITY.md).

### Efficiency

- Forecasts are cached for 15 minutes per ~1 km cell, places for 24 hours and Gemini wording for 30 minutes (keyed by SHA-256 of the input), all as LRU with single-flight (`src/server/cache.ts`).
- One Gemini call per plan, with all items in one JSON answer. Ask runs at most three tool rounds.
- Search waits 300 ms after typing and aborts stale requests; plan requests abort when the place or day changes.
- The Ask drawer is loaded with `next/dynamic` only when opened. The timeline is one memoised SVG. There is no chart, UI or CSS framework.
- Fonts are self-hosted by `next/font` with `display: swap`, and the Devanagari face is not preloaded.
- Cloud Run in Mumbai (asia-south1), close to the users, with CPU boost and scale-to-zero.

### Testing

```
npm test                 # 177 unit, server and component tests
npm run test:coverage    # with coverage gates (lines 90, branches 85, functions 90)
npm run test:e2e         # 28 Playwright runs (desktop + Pixel 7) incl. axe scans
```

| Coverage (src/lib, src/server) | Statements | Branches | Functions | Lines |
| ------------------------------ | ---------- | -------- | --------- | ----- |
| All files                      | 99.3%      | 91.6%    | 99.2%     | 99.6% |

- The engine is covered on every CPCB breakpoint, flat, spiky, all-Severe and missing-hour days, the school-walk constraint, WFH, the ranking order and exact dose and CO2 outputs.
- Routes are tested for valid requests, 400, 413, 403, 429 + Retry-After, Gemini timeout → fallback, malformed JSON → fallback, Open-Meteo 500 → 502, and the tool loop.
- Prompts are tested so an injection attempt stays inside the tags, and the number guard rejects invented and Devanagari digits.
- Component tests (React Testing Library) cover timeline arrow keys and announcements, the drawer's focus trap and Escape, form steps and focus, and the language switch.

### Accessibility

- **Structure:** landmarks, one h1 per page, a skip link, visible labels, `role="alert"` errors linked with `aria-describedby`, and live regions for plan status and answers.
- **AQI is never colour alone:** every bar has a category letter and every hour has a text label. The timeline is a keyboard group with roving tabindex ("2 pm, PM2.5 182, Very Poor"), mirrored by a table for screen readers.
- **Targets and layout:** 44 px targets, no horizontal page scroll at 320 px (the timeline scrolls inside its own box), and `prefers-reduced-motion` respected.
- **Hindi:** every piece of interface text is in `src/lib/i18n/hi.ts`, typed so a missing key fails the build, and `<html lang>` switches with it.
- **Checks:** axe finds zero WCAG 2.2 AA violations on every page, with the drawer open and in Hindi. Details in [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Run locally

```
npm ci
cp .env.example .env.local        # optional: AI_ENABLED=true and GOOGLE_CLOUD_PROJECT=<your project>
gcloud auth application-default login   # only if AI is enabled
npm run dev                       # http://localhost:3000
npm test && npm run build && npm run test:e2e
```

Without a project, everything except the Gemini wording, intake and Ask works. With `DATA_MODE=fixture` the app runs fully offline on the recorded Delhi forecast.

## Google services and Gen AI used

- **Gemini on Vertex AI** (`gemini-3.5-flash-lite`, falling back to `gemini-3.5-flash`) through the official `@google/genai` SDK, used in three places:
  - **Plan wording** (`/api/plan`): structured JSON in English or Hindi, checked by the number guard.
  - **Household intake** (`/api/intake`): one sentence becomes form fields.
  - **Ask Smogline** (`/api/ask`): function calling over the engine's what-if tools.
- **Cloud Run** (asia-south1) hosts the app, built by Cloud Build from the Dockerfile and running as a dedicated service account with only `roles/aiplatform.user`.

## License

[MIT](LICENSE)
