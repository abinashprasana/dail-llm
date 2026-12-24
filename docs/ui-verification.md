# Interface verification

Checks run on 24 December 2026 for the current interface, on Windows with the production build. The [design specification](UI_DESIGN_SPEC.md) describes what was built.

| Check | Result |
|---|---|
| Python suite | 95 passed |
| Frontend unit suite | 44 passed |
| Browser suite | 75 passed; 29 viewport-specific cases skipped |
| TypeScript, ESLint, Ruff | Passed |
| Production build and size budgets | Passed |
| Automated accessibility (axe) | No violations on nine page views, at 1440 and 390 px, with motion on |

The nine views are Overview, Ask, the three Lab panels, and the four Research views. None scrolls sideways at either width.

Browser tests cover the chamber film and its still fallback, manual trace controls, native scrolling, the archive record and stamp, keyboard tabs, date selection, source removal and restoration, deep links, enlarged text, reduced motion, busy responses, Unicode limits, and stale requests. All 17 visual baselines were regenerated and inspected.

## Build sizes

| Asset | Raw bytes |
|---|---:|
| Initial JavaScript, including static imports | about 397,000 |
| Application CSS | about 38,000 |
| Chamber film, wide screens only | 2,483,191 |
| Page-edge film | 1,308,675 |

`frontend/scripts/check-bundle-budget.mjs` enforces the JavaScript, CSS, and research payload limits on every build, and verifies the hash of each recorded research example.

## Limits

- Q&A responses are mocked in the browser suite, so it does not prove that public search works.
- The suite uses Chromium with mobile emulation, not physical phones or other browser engines.
- Automated accessibility checks do not establish accessibility for every assistive technology.
- Docker is not installed on the local machine. Container builds and their HTTP checks run in CI.

No model was retrained and no published result changed during the interface work. Pilot findings remain exploratory; see [the pilot results](pilot-results.md) and [the research interface guide](research-ui.md).
