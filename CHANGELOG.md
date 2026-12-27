# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions mark verified scope.

## [Unreleased]

## [1.0.0] - 2026-12-27
Portfolio Release: Phase 3.1, Titanium Ledger. The repository is public from this release on.
### Added
- Knowledge transfer of the reusable frontend, 3D, motion, testing and deployment techniques
  (`docs/KNOWLEDGE_TRANSFER.md`), and a record of the deployed images in `docs/OPERATIONS.md`.
- A recording of the final design, made from the running application (`docs/recordings/`).
- A copyright notice for the original code (`NOTICE.md`); no licence is chosen.
### Changed
- Phase 3.1, Design A "Titanium Ledger" on every screen, in both tones: new tokens, Archivo display type (OFL-1.1),
  the entrance with a construction drawing and measuring lens, the Overview as first page, the workspace's *Drawing*
  mode, ledger layouts for lists and records, the walkthrough on the same tokens.
- Smoother motion on modest graphics hardware, measured in native Edge (`docs/phase3_1/MOTION_PERFORMANCE.md`).
- The web image starts from the official `nginx:stable-alpine` (nginx 1.30.9) and still runs without root.

### Fixed
- 16 known advisories for nginx 1.30.6 in the web image.
- `scripts/verify.sh` no longer retags the demo's images: it builds the separate e2e stack's images.

## [0.4.0] - 2026-12-22
### Added
- Titanium design system: tokens, type, controls and a grouped shell, in light and dark; new sign-in, not-found,
  no-access and ended-session states.
- Asset Explorer: selection marked by an edge outline, a component tally, a regrouped view deck and inspector.
- Status chips with the server's counts per status, a reviews inbox, a switch between matrix and graph, and a risk matrix
  whose cells open the risks they count.
- Verification Center: the coverage gate's minimum as recorded in the evidence (migration V6), each run's branch
  history, and a release stage marked as not recorded by CI.
- Aerospace Studio at `/studio`: a product tour without sign-in that calls no API, with a scroll-driven assembly, the
  workflow, the recorded evidence and the architecture.
- Lab performance tool (`scripts/perf_lab.mjs`) and `docs/PERFORMANCE.md`; first-frame marks in both 3D views.
- Case study, demo storyboard and a script that records the demo in a real browser.
- The dependency scan can read the images of another Compose project.
### Changed
- The tour loads its 3D scene when the model is shown, so its text paints first.
- New screenshots of every screen, as WebP.
### Fixed
- Coverage in documents is truncated like in the application, never rounded up; Planning and the matrix name total and
  applicable requirements.
- Leaving the Asset Explorer releases its graphics context.
- The part label stays clear of the view buttons in short or narrow windows and at 200 % zoom.
- A run report no longer shifts when its branch history loads.
- The tour's button is legible in the dark theme; the experiment's later stages show as skipped or not run.

## [0.3.0] - 2026-12-21
### Added
- 3D view: stepless exploded view, viewpoints, focus on a part, status colours, orientation, full screen, shortcuts.
- Dark theme, search across records and pages with Ctrl K, finding preview, owner and overdue filters, severity sorting.
- Inspections show the margin to the nearest limit and say when there is no measured value.
- Screenshot baselines for four screens in both themes, compared on fresh data with a limit of 100 pixels.
- Reviews: list of waiting and decided reviews, comparison of the measurements before and after, decision with an optional
  follow-up action.
- Review packet of a finding for printing or saving as PDF.
- Planning: work packages with linked corrective actions, risk register with a documented score, decision register with a
  second person, and an overview of what is due next.
- Planning records in search, timeline and audit trail. Four more software requirements linked to their tests.
- Sign-in throttling: five failed attempts for one account from one address in 15 minutes block it for a while.
- Engineers can edit name, description, location and lifecycle of an asset; each change is audited. The registry pages
  through all assets.
- Dependency scan of Maven, npm and image packages against the OSV database (`scripts/scan_dependencies.py`).
- Operating instructions, security notes, and a requirements matrix generated from the running application.
- Controlled regression experiment: a deliberate defect, its failing run and the passing repair, kept as evidence.
### Changed
- The images install Alpine's security updates when they are built. The database runs from a small image of its own.
- nginx replaces the `X-Forwarded-For` header instead of appending to it.
- The start page opens the asset that needs attention first, chosen by the server across all assets, instead of a fixed
  one.
### Fixed
- After a finding step the keyboard focus stays at the next step.
- A review can no longer be approved when a later inspection of the same requirement failed.
- Every menu item stays visible at common laptop widths; before, the last items could be cut off.

## [0.2.0] - 2026-12-20
### Added
- Verification Center: import of real JUnit and JaCoCo reports with provenance, run history, pipeline, test details,
  coverage with denominators and comparison of runs.
- `scripts/verify.sh` runs every local check and records the result, `scripts/demo.sh` starts the demo.
- CI collects the same evidence and has one gate job.
- Requirements matrix with gaps and outdated evidence, traceability graph with table view, engineering timeline.
- Software requirements of AeroTrace linked to its automated tests.
- Contribution workflow, issue and pull request templates.
### Fixed
- The main menu no longer widens the page on phones.

## [0.1.0] - 2026-12-20
### Added
- Asset workspace with a procedural 3D model linked to component records, exploded view and isolation.
- Inspections with server-side evaluation of limits.
- Findings with corrective actions, re-inspection evidence, independent review and an append-only audit trail.
- Roles for engineer, reviewer and administrator with session sign-in.
- Unit, PostgreSQL integration, frontend and end-to-end tests, Docker Compose stack and CI workflow.
