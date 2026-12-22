# Phase 3 plan: Aerospace Studio (v0.4.0)

Goal: every screen of the working application redesigned in one coherent system, a separate cinematic presentation
route, and a truthful presentation package. Architecture, data, tests and history stay as they are. v1.0.0 and any
publication need a separate approval.

## Baseline (2026-12-22)
- `main` = `origin/main` = `e6f2b4e`; tags v0.1.0, v0.2.0, v0.3.0 (`b541194`, not moved). Repository private.
- Hosted run on `e6f2b4e`: [50850367971](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50850367971), all five jobs green.
  Release run on `b541194`: [50845738752](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50845738752): 54 unit,
  45 integration, 49 frontend, 29 end-to-end tests.
- Owner demo on `localhost:8088` healthy, volume kept. Design and screenshot work runs on separate disposable stacks.
- Open: Dependabot #10 (Maven wrapper 3.10.3, not reviewed yet), #11 (Playwright 1.66.0, conflicts with the pinned 1.65.2).
- Stack in use and kept: Angular 22 with CDK, Tailwind 4, Geist Variable and IBM Plex Mono (local), Lucide, Three.js 0.187,
  GSAP 3.15.1; Spring Boot, PostgreSQL 17, Flyway.

## Findings from the owner's screenshots, checked in code
| # | Observation | Cause | Decision |
|---|---|---|---|
| 1 | Coverage 97.2 % / 87.6 % in the app, 97.3 % / 87.7 % in STATUS and release notes | `percent()` truncates on purpose ("never rounds coverage up to a better value", tested); the documents rounded | The app's rule stands: one decimal, never rounded up, raw counts shown beside it. Documents and release notes corrected. The gate stays JaCoCo on raw counts. |
| 2 | Matrix strip sums to 29, Planning says "5 of 28" | Same data: 29 requirements, 1 not applicable, 28 apply; 5 of those lack passing evidence | Both screens name total and applicable explicitly; a test ties Planning's figure to the matrix counts. No number changes. |
| 3 | Release stage "Not run" although v0.3.0 was tagged | The schema has a `RELEASE` stage that no CI job records; tags are made by hand | The pipeline marks Release as "not recorded by CI" and explains it. A tag never turns a stage green. |
| 4 | Dates and ages | Dates are local calendar dates, ages relative to today | Kept; the time zone of times is stated where times appear. |

## Routes and acceptance (before, after)
| Route | Roles | Before | Accepted when |
|---|---|---|---|
| `/sign-in` | all | centred card | split layout with illustration, password reveal, 429 wait shown, destination kept |
| `/assets/:ref?component=` | all | 3 panes, plain lists, cramped deck | refined registry/tree, studio lighting, selection outline, grouped deck, inspector order identity, finding, evidence, history |
| `/findings?preview=` | all | filter row, table, empty space | header with real counts as filters, chips, table plus preview pane, one-page pager hidden |
| `/findings/:ref`, `/findings/:ref/packet` | all | trace column + history | same data, new hierarchy; packet unchanged on paper |
| `/reviews`, `/reviews/:ref` | all, decision reviewer | narrow list, detail page | inbox list with detail beside it, evidence chain, eligibility stated |
| `/traceability?ref=`, `/traceability/graph?focus=` | all | strip + table, plain graph button | status bar with total and applicable, Matrix/Graph switch, synchronized detail |
| `/timeline` | all | grouped list | date groups, type markers, filters, selected detail |
| `/planning`, `/planning/work-packages`, `/risks`, `/decisions` | all, edits by role | lists, pale matrix | priority queue with definitions, legible matrix with cell drill-down |
| `/verification/:ref` | all, import admin | strong history, plain pipeline | run rail, connected pipeline, gate markers on coverage, run comparison, experiment explained |
| `/audit` | reviewer, admin | list | same system |
| new `/studio` | public, no API | none | lazy route, poster first, chapters, reduced motion and no-WebGL paths |

## Slices
1. **Baseline and correctness** `chore/phase-3-baseline`, #22: plan, live before screenshots, findings 1 to 3, tests.
2. **Design system and shell** `feat/titanium-design-system`, #23: tokens, controls, shell, sign-in, error pages.
3. **Asset Explorer** `feat/asset-explorer-polish`, #24.
4. **Workflow screens** `feat/workflow-screens`, #25: findings, reviews, traceability, timeline, planning.
5. **Verification** `feat/verification-experience`, #26.
6. **Aerospace Studio** `feat/aerospace-studio`, #27.
7. **Quality and presentation** #28. Done as one branch, `feat/assurance-package` (pull request 35), instead of the
   two branches planned: the fixes came out of the same checks as the documents.
8. **Private v0.4.0** when all checks are green: `chore/release-v0.4.0`, after run 50988101484 on `608d2eb`.

Slices 1 to 6 were merged as pull requests 29 to 34. All eight are done.

## Before screenshots
Live captures of `main` `e6f2b4e` on a disposable stack with the seeded synthetic data and three real imported runs,
Chromium 1255 (Playwright 1.65.2) with software WebGL, reduced motion: [1440 px](phase3/before-1440.jpg),
[widths 1920 to 390 px](phase3/before-widths.jpg). The full set stays outside Git.

## Decisions taken before scaling
- **Shell:** a compact top bar, not a side rail. The 3D workspace needs width more than height, and a rail would take
  64 to 200 px from it. Navigation is grouped (work, evidence, planning), and below 1180 px it moves into a menu
  drawer instead of wrapping. The demo-data label stays visible at every width as a short label next to the logo,
  with the full statement one click away.
- **Studio is public in the router** but calls no API: its evidence figures are a static snapshot of one verified run,
  labelled with commit and date. "Open AeroTrace" leads to sign-in.
- **The specification itself is not committed:** it holds personal context. It stays local beside the repository;
  this plan and `DESIGN.md` carry what the code needs. Application documents for the owner stay outside Git.
- No new runtime dependency unless a slice proves the need; charts are SVG/CSS.
