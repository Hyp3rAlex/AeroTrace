# 0007 Reviews, packets and planning records

**Status:** accepted, 2026-12-20

## Decision
- The review list reads `technical_review`. A decision still goes through `FindingWorkflow`, so there is one set of rules.
- A rejection can request one corrective action. It is mandatory, so the existing rule blocks the next submission.
- The packet is a page for the browser's own print function, not a PDF made on the server. It is read in one database
  snapshot (repeatable read) and names the version of the record.
- Work packages, risks and decisions are separate tables with version, owner and audit entries.
- A corrective action belongs to at most one work package. A work package is done only when its actions are done and each of
  its risks has a treatment.
- Risk score = likelihood times impact, each from 1 to 5, calculated by the database. Level: up to 5 low, 6 to 12 medium,
  from 15 high. The remaining risk cannot be higher than the original one.
- A decision is proposed by an engineer and decided by a reviewer, never by the same person. Decided records are not edited.
  A new accepted decision replaces the old one, and both stay readable.
- The overview counts stored records at the time of the request. It keeps no figures of its own.

## Consequences
- The packet has no signature and no checksum. It is a copy for reading; the application holds the record.
- The score is a common planning aid. It is not a safety assessment, and the pages say so.
- There is no history of figures, so the overview shows no trend.
