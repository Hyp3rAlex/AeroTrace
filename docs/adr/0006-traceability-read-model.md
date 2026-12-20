# 0006 Derive evidence status across modules at read time

**Status:** accepted, 2026-12-20

## Decision
- A requirement is checked by inspections (asset, process) or by linked automated tests (software). The link holds the stable
  identifier of the test, a reason, and who linked it when.
- The status is calculated from stored records on each read: failed, outdated, not run, no check defined, passed, or
  documented as not applicable. The worst case decides.
- A software result is outdated when it belongs to another commit than the running application, or than the newest tested
  commit when the application does not know its own. Results from modified files are outdated too.
- An inspection is outdated when a corrective action for the same component and requirement was completed after it.
- The matrix, graph and timeline read several modules with plain SQL in the `traceability` package. They never write there.
- The timeline uses the audit trail, so it cannot disagree with it. Test runs are added with their execution time.
- The graph is drawn with HTML and SVG in fixed columns. A graph library was not needed for about 70 records.

## Consequences
- After every commit, software evidence is outdated until that commit has been tested. This is intended.
- All requirements are evaluated for each request. Beyond a few thousand this needs paging in SQL.
- Inspections have no expiry date, because no interval is defined in the demo data.
