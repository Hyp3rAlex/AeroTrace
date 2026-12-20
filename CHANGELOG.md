# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions mark verified scope.

## [Unreleased]
### Added
- 3D view: stepless exploded view, viewpoints, focus on a part, status colours, orientation, full screen, shortcuts.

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
