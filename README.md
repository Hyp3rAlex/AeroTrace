# AeroTrace

Trace every quality finding from its requirement to verified evidence, on a 3D model of the asset.

![Sign-in page: the assembly as a construction drawing, with the measuring lens showing the rendered part beneath](docs/screenshots/sign-in.webp)

[Watch a 21-second recording](docs/recordings/aerotrace-tour.webm) of the running application, without sound: the lens on the
sign-in drawing, the Overview, and the workspace taking the assembly apart in Material and Drawing mode.

AeroTrace is an independent portfolio demonstrator. All assets, people and records are synthetic. It is not certified,
not affiliated with any manufacturer, and not for operational maintenance or safety decisions.

## What works today
- **Entrance and overview**: the sign-in page shows the generated assembly as a construction drawing; a measuring lens
  shows the rendered part beneath it, and the drawing gives way to the rendering once you sign in. The first page after
  sign-in leads with how many components need attention, counted from the records. Light and dark themes throughout.
  With reduced motion nothing moves by itself and the change to the rendering is immediate.
- **3D explorer**: eight separate parts, each linked to a database record. Select in the model or in the list, isolate a
  part, or pull the assembly apart. Without WebGL the list offers the same records.
- **Inspections**: the server compares a measured value with the limits and sets the outcome.
- **Findings workflow**: open, in progress, awaiting verification, resolved, with a count per status from the server. A
  finding can only be submitted when its mandatory actions are done and a passing re-inspection exists. Only a reviewer
  can resolve it.
- **Trace and history**: requirement, failed inspection, corrective action, evidence and review on one page, with an
  append-only audit trail.
- **Verification Center**: results of AeroTrace's own automated tests, imported from real reports with commit and source.
  Each coverage bar marks the gate's minimum as recorded with the run, and each run lists the other runs on its branch.
  A stage that did not run is shown as skipped or not run, never as failed.
- **Traceability**: requirements with their evidence, open gaps and outdated results, as matrix, graph and timeline.
- **Reviews**: waiting and decided reviews, before and after measurements side by side, rejection with a required
  follow-up, and a review packet to print or save as PDF.
- **Planning**: work packages with their corrective actions, a risk register with a documented score, a decision register
  that needs a second person, and an overview of what is due next. A planning aid for synthetic data, not a safety
  assessment.
- **Registry**: engineers edit asset details with an audit entry; an asset with open findings cannot be retired.
- **Aerospace Studio** (`/studio`): the product as one scrolling story, without signing in. The generated model goes
  from line drawing to rendering and comes apart; then the workflow, the recorded test evidence and the architecture.
  Every figure on it comes from a recorded run. Phones, reduced motion and browsers without WebGL get a still version.
- **Security basics**: roles checked by the server, CSRF protection, throttled sign-in, dependency scan
  ([notes](docs/SECURITY.md)).

![Overview: the attention count beside the assembly drawing](docs/screenshots/overview.webp)

![Asset workspace with the selected fan rotor and its failed inspection](docs/screenshots/workspace.webp)

![Drawing mode, exploded, with the lens over the selected part](docs/screenshots/exploded.webp)

![Aerospace Studio, the product tour, in the dark theme](docs/screenshots/studio.webp)

![Trace of one finding](docs/screenshots/finding.webp)

![Review with the measurements before and after](docs/screenshots/review.webp)

![Planning overview with what is due next and the risk matrix](docs/screenshots/planning.webp)

![Verification Center with imported test runs, including the failed experiment run](docs/screenshots/verification.webp)

Planned work and known gaps are listed openly in [docs/PLAN.md](docs/PLAN.md) and [docs/STATUS.md](docs/STATUS.md).
The project in two pages: [case study](docs/CASE_STUDY.md). A 90-second walk-through: [demo storyboard](docs/DEMO.md).
Lab page-load measurements: [docs/PERFORMANCE.md](docs/PERFORMANCE.md). Frame times of the motion, measured in Edge on a
laptop's integrated graphics: [docs/phase3_1/MOTION_PERFORMANCE.md](docs/phase3_1/MOTION_PERFORMANCE.md). The design
direction and its sources: [DESIGN.md](DESIGN.md) and [docs/phase3_1](docs/phase3_1/README.md).
Each requirement and its current evidence: [docs/REQUIREMENTS_MATRIX.md](docs/REQUIREMENTS_MATRIX.md), generated from the running
application with `scripts/requirements_matrix.py`.

## Run it
You need Docker.

```bash
cp .env.example .env
docker compose up -d --build --wait
```

Open http://localhost:8088 and sign in as `engineer`, `engineer2`, `reviewer` or `admin`. The password is
`AEROTRACE_DEMO_PASSWORD` from `.env` (default `demo-aerotrace`, for local use only).

Reset all data: `docker compose down -v`. More in the [operating instructions](docs/OPERATIONS.md).

### A 90-second tour
Press `Ctrl K` at any time to find a record or page.

0. Without signing in, open http://localhost:8088/studio for the overview.
1. Sign in as `engineer`. The Overview counts what needs attention. **Open the assembly**: the fan rotor is selected
   because it has an open finding. Press **Explode**, then **Drawing**, and move the pointer over the model.
2. Open finding **QA-0001**. Submission is blocked, and the page says why.
3. Complete the action, open the component, and record an inspection with 1.50 mm.
4. Go back to QA-0001 and submit it with the new inspection as evidence.
5. Sign in as `reviewer`, open **Reviews** and approve it. The part in the 3D model turns green, because its status comes
   from the records. **Print packet** on the finding gives the whole chain on paper.
6. Open **Planning**: what is due next, and figures that lead to the records they count.
7. Open **Verification**: AeroTrace's own test results, including a deliberately broken and repaired run.

## Test it
```bash
cd backend && ./mvnw verify                      # JDK 21 and Docker: unit, integration, coverage gate
cd frontend && npm ci --ignore-scripts && npx ng test --watch=false
scripts/e2e.sh                                   # full stack in a real browser, isolated from your demo data
scripts/scan_dependencies.py                     # known vulnerabilities of all packages and images (OSV)
AEROTRACE_SCAN_PROJECT=aerotrace-e2e scripts/scan_dependencies.py   # the same for another Compose project's images
```

## How it is built
Java 21, Spring Boot 4, PostgreSQL 17 with Flyway, Angular 22, Three.js, GSAP, Tailwind CSS 4, Docker Compose.
See [architecture and data model](docs/ARCHITECTURE.md), [decisions](docs/adr), [design system](DESIGN.md) and
[third-party notices](THIRD_PARTY_NOTICES.md). The API description is at `/api/docs/ui` after signing in.

Developed by Alexander Yordanov with AI assistance (Claude Code). Copyright © 2026 Alexander Yordanov; no licence has
been chosen, so all rights are reserved ([notice](NOTICE.md)). Third-party components keep their own licences
([third-party notices](THIRD_PARTY_NOTICES.md)).
