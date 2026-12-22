# Status

**Checkpoint:** v0.3.0, Engineering Management, 2026-12-21. The repository is private; nothing is deployed.

**Phase 3 in progress** (plan: [PHASE_3_PLAN.md](PHASE_3_PLAN.md), milestone v0.4.0). Done: slice 1, consistent evidence
figures (pull request 29); slice 2, the Titanium design system, shell, sign-in, not-found, no-access and ended-session
states (pull request 30); slice 3, the Asset Explorer with edge selection and a component tally (pull request 31);
slice 4, the workflow screens: status chips with server counts, the reviews inbox, the Matrix and Graph switch, a risk
matrix whose cells open the risks they count (pull request 32); slice 5, the Verification Center, with the gate minimum
recorded in the evidence (migration V6) and each run's branch history (pull request 33); slice 6, the Aerospace
Studio at `/studio`, a product tour without sign-in that calls no API (pull request 34). In review: slice 7, the
assurance package: a sweep of every route at eight widths in both themes, lab performance measurements
([PERFORMANCE.md](PERFORMANCE.md)), the refreshed dependency scan, new screenshots, the case study and the demo
storyboard. The verified results below are still
those of v0.3.0 until the v0.4.0 run.

## Verified results
Measured by GitHub Actions on `main`, commit `4f19ba5`
([run](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50838728297)). The pull request that adds this page adds one
browser test; its own run is linked from the pull request.

| Check | Command | Result |
|---|---|---|
| Backend unit tests | `./mvnw verify` in `backend` | 54 passed |
| Backend integration tests on PostgreSQL 17 | same command | 45 passed |
| Backend coverage, no exclusions | same command | 97.2 % lines (1528/1571), 87.6 % branches (513/585), one decimal, never rounded up; gate 80 % / 65 % on the raw counts |
| Frontend unit and component tests | `npx ng test --watch=false` | 49 passed |
| End to end, containers, Chromium | `scripts/e2e.sh` | 28 passed, includes axe scans, width checks at 390, 820 and 1280 px and 8 screenshot comparisons |
| Dependency scan | `scripts/scan_dependencies.py` | Maven and npm: no known vulnerability. 16 advisories for nginx 1.30.6 in the web image, none for a feature in use ([details](SECURITY.md)) |

## Regression experiment (issue 7)
A defect was introduced on purpose to show that the checks stop it, in draft pull request 19, which was closed without
merging. The upper inspection limit was made exclusive:
- commit `b2ebe41`: [run 50836859330](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50836859330) failed in
  `InspectionOutcomeTest#limitsAreInclusiveOnBothSides` (expected PASS, got FAIL at exactly 1.80 mm); the gate refused.
- commit `9950ddc` restored it: [run 50837362132](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50837362132) passed.
Both runs are imported into the local Verification Center as separate runs. `main` never contained the defect.

## Golden path (specification, section 2)
| Step | State |
|---|---|
| 1 to 5: sign in, select, inspect, act, review | works, covered end to end |
| 6: trace chain | works, including software tests |
| 7: persistence, history, 3D status from backend data | works, covered |
| 8: QA evidence in the app, review packet to print or save as PDF | works, covered |

## Open gaps that the application itself shows
- REQ-0212: no test with a real screen reader.
- REQ-0213: no frame rate measured on a real graphics card.
- REQ-0106 and REQ-0108: demo assets without inspections. This is synthetic data and is shown as not run on purpose.

## Not verified
- Real phones, and WebKit (Safari's engine). Firefox (Playwright build 1572) was smoke-tested once by a script on
  eight routes including the tour, not in the automated suite.
- The Aerospace Studio's 3D model on real graphics hardware: the tests and screenshots use the software renderer.
- HTTPS operation and the `Secure` cookie flag.
- Kubernetes and native Windows operation.

## Known limitations
- Sign-in throttling counts in memory: a restart clears it, and several API instances would count separately.
- The nginx base image pins nginx 1.30.6. Rebuild when it publishes a newer version.
- The audit trigger prevents accidental changes. A database owner can remove it.
- Evidence files are checked for form and consistency, not signed. Trust rests on the administrator who imports them.
- Demo dates are relative to the day the database was first seeded.
- Planning scores are a planning aid for synthetic data, not a safety assessment.
- At 200 % zoom in a short window (640 by 400 CSS pixels), the 3D view's part label can slide under the view buttons.
  The same part, reference and status are in the panel below the view.
- WebKit was not tested: this machine lacks its system libraries, and installing them needs administrator rights.
- On a throttled laptop profile the Asset Explorer's largest paint comes at 2.7 s (cold) and 5.1 s (warm), above the
  2.5 s target: building the 3D scene holds the main thread while the inspector's text waits. Lab values only, see
  [PERFORMANCE.md](PERFORMANCE.md).

## Decisions
See `docs/adr`. PrimeNG was dropped because version 22 needs a commercial or yearly renewed licence (ADR 0002). The 3D model
is generated in code (ADR 0003). Evidence is imported, never created in the application (ADR 0005). Reviews and planning
records are kept as history (ADR 0007). Sign-in throttling and image updates: ADR 0008.

## Next smallest task
Phase 2 is complete. Phase 3 was approved on 22 Dec 2026 and is in progress (see the top of this page).
