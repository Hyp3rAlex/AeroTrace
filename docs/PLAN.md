# Plan

## Phase 0 and 1: working core (done, see STATUS.md)
Registry, inspections, findings, actions, review, audit trail, sign-in with roles, 3D explorer, tests, Compose, CI file.

## Phase 2: depth and assurance
Ordered by value. One item is roughly one session.

| # | Item | Done when |
|---|---|---|
| 1 | **Verification Center** | A script turns real JUnit and JaCoCo reports into a normalised file with source, commit and time. An authenticated import stores it. The page shows runs, suites and coverage, and "no data" when there is none. |
| 2 | **Software requirements** | Software requirements link to real test identifiers, separate from physical inspections. |
| 3 | **Review packet export** | A finding can be exported as a print-ready report with provenance (golden path step 8). |
| 4 | Traceability matrix and graph | Requirement to inspection, finding and review, with a table alternative. |
| 5 | Risks, decisions, work packages | Persisted, editable, linked to findings or requirements. |
| 6 | Regression demonstration | A rule is broken on a local branch, the tests fail, the result is documented, `main` stays green. |
| 7 | Dependency scan | Result documented with open findings. |

## Phase 3: presentation and release
Cinematic presentation page, dark theme, visual regression baselines, operating manual, optional Kubernetes and Windows
notes, case study, CV text. Publication only after approval.
