# Architecture

## Layers

```
src/lib/        pure TypeScript, no React, no Next.js, no server code (ESLint-enforced)
  air/          Open-Meteo clients (fetch injected), CPCB AQI, Zod types
  engine/       the planner: day, windows, routines, commute, indoor, health, swaps,
                exposure, impact, rank, simulate (what-if tools), index (buildPlan)
  profile/      household schema, defaults, the anonymous community profile
  api/          request/response contracts shared by routes and browser, fetch helpers
  i18n/         English and Hindi interface text
src/server/     server-only: env, http guards, rate limiter, caches, air service,
  gemini/       Vertex client, prompts, schemas, number guard, narrate, ask (tools), intake
  routes/       route handler factories with injectable dependencies
src/app/        Next.js pages and thin route files
src/features/   client UI by feature: location, profile, timeline, plan, ask, share, i18n
src/components/ small form controls
```

Dependencies only point inward: `app → features → lib` and `app/api → server → lib`. The engine never reads the clock (`now` is passed in) and never does I/O. A lint rule forbids `Date.now()` and `fetch` there.

## Request flow for a plan

1. The browser posts `{ lat, lon, placeName, day, profile }` to `/api/plan`. The profile comes from localStorage; shared community links use the anonymous profile.
2. The route checks the origin, rate limit, body size and `.strict()` schema.
3. `getForecast` returns the cached 48-hour forecast for the ~1 km cell, or fetches it from Open-Meteo.
4. `buildPlan` builds the day's 24 hours, the windows and every rule's recommendations with impact, then ranks and splits them into sections.
5. `narratePlan` sends the engine's output (no names) to Gemini once, validates the JSON, keeps only sentences that pass the number guard, and caches the result for 30 minutes. On any failure it falls back to the engine's words.
6. The UI renders the masthead, timeline, top three, sections, swaps table and day totals.

## Ask Smogline

`/api/ask` rebuilds the engine context for the same place and day, then runs up to three rounds of Gemini function calling. The four tools (`hourly_air`, `best_window`, `compare_times`, `commute_switch`) are Zod-validated wrappers over `src/lib/engine/simulate.ts`. The answer must use only numbers from the context, the question or tool results; otherwise a rule-written answer is returned. Every tool run is reported back as a plain label ("Compared 5 pm with 3 pm").

## Why these choices

- **Next.js route handlers** keep Vertex AI calls and the service account on the server.
- **Vertex AI instead of an API key** leaves no secret to leak or rotate; Cloud Run's identity does the authentication.
- **Engine first, model second** keeps the numbers right when the model is wrong, slow or offline, and makes the logic fully testable.
- **No database:** the profile is the user's, so it stays in their browser. The server only caches public forecast data and non-personal wording.
- **Hand-written SVG and CSS Modules** keep the bundle small and give full control over accessibility.
