# 0005 Import real test evidence as insert-only records

**Status:** accepted, 2026-12-20

## Context
The application has to show what its automated tests prove, without turning into a dashboard of invented figures.

## Decision
- `scripts/collect_evidence.py` reads JUnit and JaCoCo XML and writes one JSON file. It runs nothing and needs no packages.
  XML with entity definitions, wrong totals or excessive size is refused. A missing report means "not run".
- Only administrators can import. The API never fetches addresses and recalculates counts and status itself. A file whose
  stages contradict its tests is refused.
- A fingerprint over commit, report hashes and stages makes a repeated import harmless.
- Execution time, import time and importing person are stored separately.
- Evidence is written in bulk and never changed, so this package uses plain SQL (`JdbcClient`) instead of entities.
- Software evidence has no influence on the status of an asset.

## Consequences
- The importer trusts its administrator: hashes detect accidental changes, not a forged report.
- A local run from a modified working tree is allowed, but marked as not reproducible.
- `PASSED` needs every stage except release. Everything else without a failure is "incomplete".
