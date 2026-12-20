# Status

**Checkpoint:** Phase 0 and Phase 1 complete, 2026-12-20. Nothing has been pushed or published.

## Verified results (local, WSL2 Ubuntu, 2026-12-20)
| Check | Command | Result |
|---|---|---|
| Backend unit tests | `./mvnw verify` in `backend` | 31 passed |
| Backend integration tests on PostgreSQL 17 | same command | 12 passed |
| Coverage, whole backend, no exclusions | same command | 97.3 % lines (603/620), 88.5 % branches (139/157); gate 80 % / 65 % |
| Frontend unit and component tests | `npx ng test --watch=false` | 23 passed |
| End to end, containers, Chromium | `scripts/e2e.sh` | 10 passed, includes axe scans of 5 screens and 1 dialog |
| Production build | `npx ng build` | 87 kB initial transfer, 3D chunk 147 kB (estimates by Angular CLI) |
| Demo stack | `docker compose up -d --build --wait` | db, api and web healthy on http://localhost:8088 |

## Golden path (specification, section 2)
| Step | State |
|---|---|
| 1 to 5: sign in, select, inspect, act, review | works, covered end to end |
| 6: trace chain | works for inspections. **Software test evidence is missing** (plan 1 and 2) |
| 7: persistence, history, 3D status from backend data | works, covered |
| 8: export of a review packet, QA evidence in the app | **missing** (plan 1 and 3) |

## Not verified
- The GitHub Actions workflow has never run. There is no remote.
- Browsers other than Chromium, real phones and screen readers.
- 3D frame rate on a real graphics card. Tests render in software at about 2 s per frame; the model has about 69,000
  triangles per frame, and an idle view draws nothing.
- Dependency vulnerabilities have not been scanned.
- Kubernetes and native Windows operation.

## Known limitations
- `/assets` always opens AT-0042. With other seed data this redirect has to change.
- The asset registry is read-only, and the list shows at most 50 assets.
- When a step changes the available buttons, keyboard focus goes back to the page instead of the next button.
- Sign-in has no rate limit. Do not expose the demo to the internet.
- The audit trigger prevents accidental changes. A database owner can remove it.
- Demo dates are relative to the day the database was first seeded.

## Decisions
See `docs/adr`. Two deviations from the specification need to be known: PrimeNG was dropped because version 22 needs a
commercial or yearly renewed licence (ADR 0002), and the 3D model is generated in code instead of loaded as GLB (ADR 0003).

## Next smallest task
Plan item 1, Verification Center: write `scripts/collect-evidence` to turn `backend/target/surefire-reports`,
`failsafe-reports`, `site/jacoco/jacoco.csv` and `frontend/test-results/junit.xml` into one JSON file with commit and time.
