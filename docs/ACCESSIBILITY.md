# Accessibility

Target: **WCAG 2.2 AA**.

## What was tested

| Check                                            | How                                                                                                                                                                                                                                                         | Result                                                                               |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Automated rules (WCAG 2.0/2.1/2.2 A and AA tags) | `@axe-core/playwright` on `/`, every plan tab (Overview, Your day, Swaps, Ask Smogline), `/about`, and `/` in Hindi, on desktop Chrome and Pixel 7 (`e2e/a11y.spec.ts`)                                                                                     | 0 violations                                                                         |
| Keyboard only                                    | Skip link first; place combobox with arrow keys and Enter; form steps (focus moves to each step's heading); timeline with arrow keys, Home and End; plan tabs with arrow keys, Home and End (WAI-ARIA tabs; the chosen tab is kept in the URL)              | Covered by `e2e/a11y.spec.ts`, `e2e/plan.spec.ts` and `tests/ui/components.test.tsx` |
| 320 px width                                     | No horizontal page scroll; the timeline scrolls inside its own box so each hour keeps a usable target                                                                                                                                                       | `e2e/a11y.spec.ts`                                                                   |
| Accessible names                                 | Role-and-name queries in the tests confirm what assistive tech is given: each timeline hour is a button named like "2 pm, PM2.5 160, Very Poor", the hidden table has 24 hour rows, the plan sections are tabs with `aria-selected` and labelled tab panels | Automated                                                                            |
| Screen reader pass                               | A manual NVDA + Chrome walk-through                                                                                                                                                                                                                         | Not yet done; the automated checks above cover names, roles and live regions         |

## Design decisions

- **AQI is never colour alone.** Each bar carries its CPCB category letter (G, S, M, P, V, X), every focusable hour has a full text label, and the legend names the cleanest and worst windows in words.
- **Landmarks and headings:** header, nav, main and footer; one h1 per page; logical h2/h3 order.
- **Forms:** every field has a visible `<label>`; radio groups are `fieldset`/`legend`; the place search follows the WAI-ARIA combobox pattern; errors use `role="alert"` and `aria-describedby`.
- **Live regions:** search status, the AQI preview, intake results, plan readiness and Ask answers use `role="status"`/`aria-live="polite"`, with `aria-busy` while loading.
- **Targets:** buttons, links, steppers, segments and summaries are at least 44 × 44 px.
- **Focus:** a 2 px accent outline with a 2 px offset, never removed.
- **Contrast:** body ink is 16:1 and secondary text 6.5:1 on the paper background; links and buttons use #1F4E79.
- **Motion:** only two animations (bars grow in 200 ms; nothing else moves), both off under `prefers-reduced-motion`.
- **Language:** all interface text in English and Hindi (`src/lib/i18n/`, typed so a missing Hindi key fails the build); `<html lang>` follows the switch; IBM Plex Sans Devanagari is self-hosted.
- **Print:** a one-page A4 plan layout without the interactive controls.
