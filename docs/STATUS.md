**Phase 3.1 ready for review (2026-12-24): Design A, Titanium Ledger, built into every screen.** The owner chose
Design A on 2026-12-23; B and C were not developed. Branch `design/phase-3-1-concepts`, pushed with the owner's approval and
open as a pull request into `main`, not merged; `main` and the demo on port 8088 still run v0.4.0. Built on the branch: the Titanium Ledger tokens
in both tones, Archivo display type (OFL-1.1, bundled), the entrance with the construction drawing and measuring lens,
the Overview as first page, the workspace's *Drawing* mode, the ledger layout of every list and record page, the
walkthrough on the same tokens, and every state at phone, tablet and desktop widths. Motion measured in native Edge on
the owner's laptop (Intel UHD 620, with permission): in the final run 1 motion frame in 4275 over 33 ms (33.4 ms), and every
frame over 50 ms belongs to a page change
([phase3_1/MOTION_PERFORMANCE.md](phase3_1/MOTION_PERFORMANCE.md)). On commit `12af7b6`, `scripts/verify.sh` passed
every stage: 54 unit, 46 integration, 77 frontend and 41 end-to-end tests, coverage 97.2 % lines and 87.7 % branches.
The web image now uses nginx 1.30.9, which closes the 16 nginx advisories; the dependency scan finds none.
Handover with the open points: [phase3_1/HANDOVER.md](phase3_1/HANDOVER.md).

**Checkpoint:** v0.4.0, Aerospace Studio, 2026-12-22, a private tag made by hand after a green run. The repository is
private; nothing is deployed.

**Phase 3 complete** (plan: [PHASE_3_PLAN.md](PHASE_3_PLAN.md), milestone v0.4.0). Done: slice 1, consistent evidence
figures (pull request 29); slice 2, the Titanium design system, shell, sign-in, not-found, no-access and ended-session
states (pull request 30); slice 3, the Asset Explorer with edge selection and a component tally (pull request 31);
slice 4, the workflow screens: status chips with server counts, the reviews inbox, the Matrix and Graph switch, a risk
matrix whose cells open the risks they count (pull request 32); slice 5, the Verification Center, with the gate minimum
recorded in the evidence (migration V6) and each run's branch history (pull request 33); slice 6, the Aerospace
Studio at `/studio`, a product tour without sign-in that calls no API (pull request 34). Slice 7, the
assurance package (pull request 35): a sweep of every route at eight widths in both themes, lab performance measurements
([PERFORMANCE.md](PERFORMANCE.md)), the refreshed dependency scan, new screenshots, the case study and the demo
storyboard. Slice 8: this release. Presentation material: [CASE_STUDY.md](CASE_STUDY.md) and [DEMO.md](DEMO.md).

## Verified results
Measured by GitHub Actions on `main`, commit `608d2eb`, 22 Dec 2026
([run 50988101484](https://github.com/Hyp3rAlex/AeroTrace/actions/runs/50988101484)), from its evidence file. The
commit tagged v0.4.0 adds only the release notes, this page and the changelog; its own run is linked from the release.

| Check | Command | Result |
|---|---|---|
| Backend unit tests | `./mvnw verify` in `backend` | 54 passed |
| Backend integration tests on PostgreSQL 17 | same command | 46 passed |
| Backend coverage, no exclusions | same command | 97.2 % lines (1534/1577), 87.7 % branches (517/589), one decimal, never rounded up; gate 80 % / 65 % on the raw counts |
| Frontend unit and component tests | `npx ng test --watch=false` | 68 passed |
| End to end, containers, Chromium | `scripts/e2e.sh` | 39 passed, includes axe scans, width checks and screenshot comparisons |
| Dependency scan | `scripts/scan_dependencies.py` | No known vulnerability in Maven, npm or the Alpine packages of the images on the Phase 3.1 branch; the 16 nginx 1.30.6 advisories of v0.4.0 are fixed by nginx 1.30.9 ([details](SECURITY.md)) |
| Lab page loads | `scripts/perf_lab.mjs` | See [PERFORMANCE.md](PERFORMANCE.md); lab values on one laptop, not field data |

The tour at `/studio` shows the run of the commit tagged v0.3.0 and says so: a commit cannot contain the results of its
own run.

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
- REQ-0213: no frame rate measured on a real graphics card. The Phase 3.1 native measurements are documentation, not
  imported test evidence, so the application still shows this gap.
- REQ-0106 and REQ-0108: demo assets without inspections. This is synthetic data and is shown as not run on purpose.

## Not verified
- Real phones, and WebKit (Safari's engine). Firefox (Playwright build 1572) was smoke-tested once by a script on
  eight routes including the tour, not in the automated suite.
- 3D on graphics hardware other than one laptop: the automated tests use the software renderer. The Phase 3.1 branch
  was measured by hand in native Edge on an Intel UHD 620 ([phase3_1/MOTION_PERFORMANCE.md](phase3_1/MOTION_PERFORMANCE.md)).
- HTTPS operation and the `Secure` cookie flag.
- Kubernetes and native Windows operation.

## Known limitations
- Sign-in throttling counts in memory: a restart clears it, and several API instances would count separately.
- The web image follows `nginx:stable-alpine` and Alpine's updates, so a rebuild can bring newer packages than the ones tested.
- The audit trigger prevents accidental changes. A database owner can remove it.
- Evidence files are checked for form and consistency, not signed. Trust rests on the administrator who imports them.
- Demo dates are relative to the day the database was first seeded.
- Planning scores are a planning aid for synthetic data, not a safety assessment.
- WebKit was not tested: this machine lacks its system libraries, and installing them needs administrator rights.
- On a throttled laptop profile the Asset Explorer's largest paint comes at 2.7 s (cold) and 5.1 s (warm), above the
  2.5 s target: building the 3D scene holds the main thread while the inspector's text waits. Lab values only, see
  [PERFORMANCE.md](PERFORMANCE.md).

## Decisions
See `docs/adr`. PrimeNG was dropped because version 22 needs a commercial or yearly renewed licence (ADR 0002). The 3D model
is generated in code (ADR 0003). Evidence is imported, never created in the application (ADR 0005). Reviews and planning
records are kept as history (ADR 0007). Sign-in throttling and image updates: ADR 0008.

## Next smallest task
The owner's review of Phase 3.1 (visual acceptance, then permission to push the branch, open a pull request and merge).
Phase 3 is complete. A public release (v1.0.0), a deployment or any change of the repository's visibility needs a
separate approval. Open choices for the owner: Dependabot pull request 10 (Maven 3.10.3, needs a rebase onto `main`)
and the explorer's late paint on slow machines (see [PERFORMANCE.md](PERFORMANCE.md)).
