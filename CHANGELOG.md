# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions mark verified scope.

## [Unreleased]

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
