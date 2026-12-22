# Performance: lab measurements

Lab values from one laptop, measured on 22 Dec 2026. They are not field data: no real users, no real network and no
graphics card were involved, and no frame rate was measured. They show where the application stands on this machine
and what changed; they do not predict what a visitor will see.

## Method
- **Tool:** `node scripts/perf_lab.mjs <base url> <demo password> 5`, with the project's pinned Playwright 1.65.2 and
  its Chromium 159.0.8154.6, headless, 1440 × 900. `ONLY=<path>` and `PROFILE=<name>` select one route or profile.
- **Application:** the production build in Docker Compose (nginx, the API, PostgreSQL 17), a separate stack with the
  synthetic demo data, signed in as the demo administrator where the route needs it.
- **Machine:** Intel Core i7-8565U (4 cores, 8 threads), 7 GB of memory visible to WSL2 (kernel 6.6.87.1), Node 24.22.3.
  WebGL is drawn by SwiftShader, a software renderer (`ANGLE, SwiftShader Device (Subzero)`).
- **Profiles:** unthrottled; and throttled through the DevTools protocol with Lighthouse's mobile values: CPU 4 times
  slower, 150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up.
- **Loads:** each run opens a fresh browser context with an empty cache (cold), then reloads (warm). Five runs per
  route and profile; the tables give the median, with the range for LCP.
- **Metrics:** FCP and LCP from the browser's paint entries; CLS from layout-shift entries without recent input.
  "Blocking" is the long-task time over 50 ms from the first paint to 3 s after load, an approximation of Lighthouse's
  Total Blocking Time, not the same figure. "3D first frame" is the mark that each 3D view sets when its first frame is
  submitted (`aerotrace:studio-first-frame`, `aerotrace:explorer-first-frame`).

Targets from the Phase 3 specification: LCP at most 2.5 s, CLS at most 0.1.

## Results (median of five runs, milliseconds)
| Route | Profile | Load | FCP | LCP (range) | CLS | Blocking | 3D first frame |
|---|---|---|---|---|---|---|---|
| `/sign-in` | unthrottled | cold | 140 | 140 (132 to 248) | 0.000 | 0 | |
| | | warm | 72 | 72 (64 to 76) | 0.000 | 0 | |
| | throttled | cold | 1832 | 1832 (1808 to 1876) | 0.000 | 0 | |
| | | warm | 392 | 392 (392 to 560) | 0.000 | 0 | |
| `/studio` | unthrottled | cold | 240 | 240 (236 to 340) | 0.000 | 232 | 617 |
| | | warm | 164 | 164 (104 to 180) | 0.000 | 89 | 464 |
| | throttled | cold | 1940 | 1940 (1920 to 2084) | 0.000 | 683 | 4035 |
| | | warm | 1196 | 1196 (964 to 1672) | 0.000 | 577 | 1822 |
| `/findings` | unthrottled | cold | 208 | 208 (196 to 288) | 0.001 | 0 | |
| | | warm | 128 | 128 (112 to 132) | 0.000 | 0 | |
| | throttled | cold | 2276 | 2276 (2260 to 2508) | 0.000 | 9 | |
| | | warm | 620 | 620 (596 to 820) | 0.000 | 0 | |
| `/assets/AT-0042` | unthrottled | cold | 228 | 300 (268 to 432) | 0.000 | 204 | 596 |
| | | warm | 164 | 532 (408 to 700) | 0.023 | 170 | 489 |
| | throttled | cold | 2340 | **2720** (2704 to 2764) | 0.023 | 485 | 4789 |
| | | warm | 992 | **5056** (4668 to 6096) | 0.023 | 329 | 4549 |
| `/verification` | unthrottled | cold | 172 | 172 (168 to 248) | 0.000 | 0 | |
| | | warm | 120 | 120 (112 to 132) | 0.002 | 0 | |
| | throttled | cold | 2240 | 2240 (2188 to 2264) | 0.000 | 62 | |
| | | warm | 572 | 572 (556 to 624) | 0.000 | 101 | |

A repeat of the throttled `/studio` loads after a later change to the tour (the model's button is hidden while the
scene loads) gave cold 1956 ms (1904 to 2172) and warm 1668 ms (1156 to 2040), with the 3D first frame at 4031 and
2757 ms: the cold figure is stable, the warm loads vary more between runs.

Bold: above the 2.5 s target. Every route stays below the CLS target. The `/studio` rows are from the build with the
scene loaded on demand (below); the other routes come from the run before that change, which does not touch them.

Transfer on a cold load (median, kB as the browser reports it): JavaScript 132 (sign-in), 161 to 162 (findings,
verification), 339 (Studio), 399 (Asset Explorer); CSS 6.9; fonts 43.9, or 58.4 where the monospace face is used.

## What the measurements changed
| Problem found | Cause | Change | Result |
|---|---|---|---|
| CLS 0.231 on a run in the Verification Center | The branch history loads after the run; it stood just below the pipeline and pushed the results, coverage and test list down when it arrived | It now comes after the test list, just before the comparison (`015e462`) | CLS 0.000 |
| The Studio's LCP counted only after the headline's entrance | The headline faded in from transparent | It rises without fading (`11dca9b`) | LCP at first paint |
| Studio LCP 3336 ms (throttled, cold), above the target | The page imported the 3D scene, so Three.js and GSAP (146 kB transferred) loaded before any text could render | The scene is imported when the model is shown | LCP 1940 ms. The 3D first frame comes about 380 ms later (3655 to 4035 ms), and the blocking time counted after first paint rose from 193 to 683 ms because the scene's set-up now runs after the first paint instead of before it |
| Graphics contexts left alive | Leaving the Asset Explorer disposed the renderer but not its context | The explorer forces the context loss, as the tour already did (`26b2120`); an end-to-end test counts contexts | See lifecycle below |

## Lifecycle
Six rounds of in-app navigation between `/studio` and `/assets/AT-0042` in one document, counting WebGL contexts with
a wrapper around `getContext` and the `webglcontextlost` event, and reading the JavaScript heap after a forced garbage
collection:

| | Contexts made | Released | Alive | Heap after GC |
|---|---|---|---|---|
| Before the fix, after 6 rounds | 13 | 6 | 7 | 11.0 MB |
| After the fix, after 6 rounds | 13 | 12 | 1 | 11.1 MB |

Each visit makes one context. After the fix, only the view on screen holds one. The heap after garbage collection grew
from 9.4 MB to 11.1 MB in the first five rounds and then stayed level; there was always exactly one canvas on the page.
The browser keeps only about 16 contexts and drops the oldest, so the leak would have broken a view after enough
visits; the heap itself did not show it.

## Bundles
`npx ng build`, compared with v0.3.0 built the same way:

| | v0.3.0 | Now |
|---|---|---|
| Initial (raw / estimated transfer) | 334.10 / 89.37 kB | 340.40 / 90.83 kB |
| Styles | 20.10 / 4.38 kB | 24.18 / 5.23 kB |
| 3D | `asset-viewer` 672.21 / 150.34 kB | shared chunk with Three.js, its line rendering and GSAP 658.07 / 146.28 kB, loaded only by the explorer and the tour's scene; `asset-viewer` 43.59 / 11.07 kB |
| Tour page | none | `studio-page` 34.15 / 9.19 kB, without the scene |

The build reports no budget warning.

## Open
- **Asset Explorer, warm and throttled: LCP 5056 ms.** The largest paint is the inspector's inspection note. With WebGL
  switched off (`NOGL=1`), the same load paints it at 1040 ms with no blocking, so building the 3D scene holds the main
  thread while that text waits. A fix would build the scene in slices that yield to the browser, or after the inspector
  has painted. Not done in Phase 3; the cold load (2720 ms) is also above the target for the same reason.
- No measurement on a real graphics card, a phone or a real network, and no frame rate.
