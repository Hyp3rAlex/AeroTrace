# AeroTrace

Trace every quality finding from its requirement to verified evidence, on a 3D model of the asset.

![Asset workspace with the selected fan rotor](docs/screenshots/workspace.png)

AeroTrace is an independent portfolio demonstrator. All assets, people and records are synthetic. It is not certified,
not affiliated with any manufacturer, and not for operational maintenance or safety decisions.

## What works today
- **3D explorer**: eight separate parts, each linked to a database record. Select in the model or in the list, isolate a
  part, or pull the assembly apart. Without WebGL the list offers the same records.
- **Inspections**: the server compares a measured value with the limits and sets the outcome.
- **Findings workflow**: open, in progress, awaiting verification, resolved. A finding can only be submitted when its
  mandatory actions are done and a passing re-inspection exists. Only a reviewer can resolve it.
- **Trace and history**: requirement, failed inspection, corrective action, evidence and review on one page, with an
  append-only audit trail.
- **Verification Center**: results of AeroTrace's own automated tests, imported from real reports with commit and source.
- **Traceability**: requirements with their evidence, open gaps and outdated results, as matrix, graph and timeline.
- **Reviews**: waiting and decided reviews, before and after measurements side by side, rejection with a required
  follow-up, and a review packet to print or save as PDF.
- **Planning**: work packages with their corrective actions, a risk register with a documented score, a decision register
  that needs a second person, and an overview of what is due next. A planning aid for synthetic data, not a safety
  assessment.
- **Registry**: engineers edit asset details with an audit entry; an asset with open findings cannot be retired.
- **Security basics**: roles checked by the server, CSRF protection, throttled sign-in, dependency scan
  ([notes](docs/SECURITY.md)).

![Exploded view of the same assembly](docs/screenshots/exploded.png)

![Trace of one finding](docs/screenshots/finding.png)

![Review with the measurements before and after](docs/screenshots/review.png)

![Planning overview with what is due next and the risk matrix](docs/screenshots/planning.png)

![Verification Center with imported test runs, including the failed experiment run](docs/screenshots/verification.png)

Planned work and known gaps are listed openly in [docs/PLAN.md](docs/PLAN.md) and [docs/STATUS.md](docs/STATUS.md).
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

1. Sign in as `engineer`. The fan rotor is selected because it has an open finding. Press **Explode**.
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
```

## How it is built
Java 21, Spring Boot 4, PostgreSQL 17 with Flyway, Angular 22, Three.js, Tailwind CSS 4, Docker Compose.
See [architecture and data model](docs/ARCHITECTURE.md), [decisions](docs/adr), [design system](DESIGN.md) and
[third-party notices](THIRD_PARTY_NOTICES.md). The API description is at `/api/docs/ui` after signing in.

Developed by Alexander Yordanov with AI assistance (Claude Code). No licence has been chosen yet, so all rights are reserved.
