# Case study: AeroTrace

AeroTrace is a portfolio demonstrator for engineering quality assurance. It links an asset's requirements to the
inspections that measured them, the findings and corrective actions that followed, the independent review that closed
them, and the automated tests of the software itself. All data is synthetic; the 3D model is generated in code and
shows no real product.

![Asset workspace with the selected fan rotor and its failed inspection](screenshots/workspace.webp)

## Problem
In an assurance workflow, the hard question is rarely "what is the status?" but "why, and who decided?". A measured
value, the requirement it was checked against, the finding it raised, the action that fixed it and the reviewer who
accepted it usually live in different places. AeroTrace keeps them in one record that cannot be quietly changed:
inspections are never edited, every write records an audit event in the same transaction, and a decision is made by a
second person.

## Decisions and why
| Decision | Reason | Record |
|---|---|---|
| One Spring Boot deployable, packages by feature (asset, quality, verification, traceability, planning, identity, audit) | One transaction for a write and its audit event; dependencies point one way and are checked | [ARCHITECTURE.md](ARCHITECTURE.md), [ADR 0001](adr/0001-stack-and-versions.md) |
| PostgreSQL with plain SQL migrations (Flyway V1 to V6), never edited once released | The schema is part of the evidence; a trigger refuses changes to the audit log | [ADR 0006](adr/0006-traceability-read-model.md) |
| Business rules in the backend (`FindingWorkflow`, `ComponentStatus`, `Inspection`) | The interface shows what the API reports, so a status cannot differ between screens | [ADR 0004](adr/0004-session-cookie-and-finding-workflow.md) |
| Angular 22 with signals and its own components | PrimeNG 22 needs a commercial or yearly renewed licence | [ADR 0002](adr/0002-own-components-instead-of-primeng.md) |
| Three.js model generated in code | No third-party or real engine geometry; each mesh name equals a component's key in the database | [ADR 0003](adr/0003-procedural-three-js-model.md) |
| Test evidence imported from real CI runs, never created in the app | The Verification Center can only show what a run produced | [ADR 0005](adr/0005-verification-evidence.md) |
| Reviews and planning records kept as history | A rejected review or a changed decision stays visible | [ADR 0007](adr/0007-reviews-and-planning-records.md) |

## What it does
- **Asset Explorer:** the model's parts carry the status that the backend derives from inspections and findings, always
  with text as well as colour. Selecting a part shows its requirement, the measured value against the tolerance band,
  its findings and history. A stepless exploded view, viewpoints, focus and isolation work by mouse, touch and keyboard.
- **Findings and reviews:** a finding moves through a workflow enforced by the server. A reviewer sees the measurements
  before and after, approves or rejects with a follow-up action, and can print the review packet.
- **Traceability:** a requirement matrix and a graph from requirement to software test, and a timeline per asset.
- **Planning:** work packages, risks and decisions, with a risk matrix whose cells open the risks they count.
- **Verification Center:** imported test runs with their pipeline, results per test type, coverage with the gate's
  minimum as recorded in the evidence, and each run's branch history. A skipped or not-run stage is never shown as
  failed, and a release tag never turns a stage green.
- **Aerospace Studio** (`/studio`): a product tour without sign-in that calls no API. Its figures come from one file,
  and unit tests check that they add up.

![The Verification Center showing the failed regression run](screenshots/verification.webp)

## Quality strategy
Four test layers run in GitHub Actions on every pull request; the coverage gate (80 % lines, 65 % branches, JaCoCo on
the raw counts, no exclusions) blocks a merge. The latest run with imported evidence, on `main` at `785e3ce`
([run 50961618408](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50961618408)), had 194 tests: 54 backend unit,
46 integration on PostgreSQL 17, 60 frontend and 34 end-to-end in containers with axe scans. Line coverage was 1534 of
1577, branch coverage 517 of 589. Current figures are in [STATUS.md](STATUS.md).

### A regression, on purpose
To show that the checks stop a real defect, draft pull request 19 made the upper inspection limit exclusive (commit
`b2ebe41`). [Run 50836859330](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50836859330) failed in
`InspectionOutcomeTest#limitsAreInclusiveOnBothSides`: a value of exactly 1.80 mm was judged FAIL instead of PASS. The
later stages were skipped or not run, and the gate refused the merge. Commit `9950ddc` restored the rule and
[run 50837362132](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50837362132) passed. The pull request was closed
without merging; `main` never contained the defect. Both runs are imported into the Verification Center as evidence.

## Timeline
| Date | Step |
|---|---|
| 20 Dec 2026 | v0.1.0, core workspace: inspections, findings workflow, reviews, audit trail, 3D explorer |
| 20 Dec 2026 | v0.2.0, verification evidence and traceability |
| 21 Dec 2026 | v0.3.0, planning records, sign-in throttling, dependency scan, the regression experiment |
| 22 Dec 2026 | Phase 3: the Titanium design system and redesign of every screen, the Aerospace Studio, an assurance pass (pull requests 29 to 34 and the assurance package) |

Releases are private tags made by hand after a green run on `main`. Nothing is deployed.

## Accessibility, security and performance
- **Accessibility:** axe runs inside the end-to-end tests. A sweep of 19 routes at 8 widths from 320 to 1920 px in both
  themes (304 page loads) found no horizontal overflow and no console errors; it found one contrast failure, the tour's
  button in the dark theme, which was fixed with a test that fails without the fix. Reduced motion is respected. No
  test with a real screen reader has been done.
- **Security:** session cookie with CSRF protection, sign-in throttling per account and address, roles checked on the
  server. A dependency scan against the public OSV database finds no known vulnerability in the Maven or npm packages
  and 16 advisories for the nginx build in the web image, none for a feature it uses. See [SECURITY.md](SECURITY.md).
- **Performance:** lab measurements only, on one laptop with a software renderer; see [PERFORMANCE.md](PERFORMANCE.md).
  On a throttled laptop profile (CPU 4 times slower, 1.6 Mbit/s), the sign-in, findings, verification and tour pages
  reach their largest paint within 2.5 s on a cold load; the Asset Explorer does not (2.7 s cold, 5.1 s warm). Layout
  shift stays at or below 0.023 everywhere.

## Lessons from the measurements
- A layout shift of 0.231 on the Verification Center came from the branch history, which loads after the run and
  pushed the results and the test list down. Moving it below the test list brought the shift to 0.000.
- The tour's headline faded in from transparent, so the browser counted its largest paint only after the animation.
  It now rises without fading.
- The tour imported its 3D scene, so its text waited for Three.js and GSAP. Loading the scene when the model is shown
  brought the throttled cold paint from 3.3 s to 1.9 s, at the cost of a slightly later first 3D frame.
- Leaving the Asset Explorer released its renderer but not its graphics context; after a few visits several contexts
  were alive. Browsers keep only about 16. The explorer now releases it, and a test counts the contexts.
- Figures in documents drifted from the application's (97.3 % against 97.2 %), because the documents rounded and the
  application deliberately truncates. The application's rule stands, and the documents were corrected.

## Limitations
- WebKit, real phones and real graphics hardware are not verified; Firefox was smoke-tested once by a script.
- On a throttled laptop profile the Asset Explorer's largest paint is late, because building the 3D scene holds the main
  thread. See [PERFORMANCE.md](PERFORMANCE.md).
- Sign-in throttling counts in memory, evidence files are checked but not signed, and the planning scores are a planning
  aid for synthetic data, not a safety assessment.

## How it was built
The code was written with an AI coding assistant (Claude Code) working from the owner's written specification. The
owner set the scope and the boundaries, and approved each phase. Every figure on this page comes from a run that is
linked here or in [STATUS.md](STATUS.md).

## Next
- Build the explorer's scene in slices that yield to the browser, so its text paints first.
- A test with a real screen reader, and a frame rate measured on real graphics hardware.
- WebKit in the automated suite on a machine that has its libraries.
