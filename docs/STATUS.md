# Status

**Checkpoint:** v0.2.0, Verification and Traceability, 2026-12-20. The repository is private; nothing is deployed.

## Verified results
Measured by GitHub Actions for pull request 12, commit `2a7ed25`
([run](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50633497996)).

| Check | Command | Result |
|---|---|---|
| Backend unit tests | `./mvnw verify` in `backend` | 38 passed |
| Backend integration tests on PostgreSQL 17 | same command | 26 passed |
| Backend coverage, no exclusions | same command | 97.9 % lines (1054/1077), 89.3 % branches (335/375); gate 80 % / 65 % |
| Frontend unit and component tests | `npx ng test --watch=false` | 34 passed |
| End to end, containers, Chromium | `scripts/e2e.sh` | 14 passed, includes axe scans and width checks at 390, 820 and 1280 px |

## Golden path (specification, section 2)
| Step | State |
|---|---|
| 1 to 5: sign in, select, inspect, act, review | works, covered end to end |
| 6: trace chain | works, including software tests |
| 7: persistence, history, 3D status from backend data | works, covered |
| 8: QA evidence in the app / export of a review packet | works / **missing** (step 2D) |

## Open gaps that the application itself shows
- REQ-0212: no test with a real screen reader.
- REQ-0213: no frame rate measured on a real graphics card.

## Not verified
- Browsers other than Chromium, and real phones.
- Dependency vulnerabilities (step 2E).
- Kubernetes and native Windows operation.

## Known limitations
- `/assets` always opens AT-0042 (step 2C).
- The asset registry is read-only, and the list shows at most 50 assets.
- Sign-in has no rate limit. Do not expose the demo to the internet.
- The audit trigger prevents accidental changes. A database owner can remove it.
- Evidence files are checked for form and consistency, not signed. Trust rests on the administrator who imports them.
- Demo dates are relative to the day the database was first seeded.

## Decisions
See `docs/adr`. PrimeNG was dropped because version 22 needs a commercial or yearly renewed licence (ADR 0002). The 3D model
is generated in code (ADR 0003). Evidence is imported, never created in the application (ADR 0005).

## Next smallest task
Step 2C, pull request for the 3D explorer, then the findings screen.
