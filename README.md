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

![Exploded view of the same assembly](docs/screenshots/exploded.png)

![Trace of one finding](docs/screenshots/finding.png)

Planned work and known gaps are listed openly in [docs/PLAN.md](docs/PLAN.md) and [docs/STATUS.md](docs/STATUS.md).

## Run it
You need Docker.

```bash
cp .env.example .env
docker compose up -d --build --wait
```

Open http://localhost:8088 and sign in as `engineer`, `engineer2`, `reviewer` or `admin`. The password is
`AEROTRACE_DEMO_PASSWORD` from `.env` (default `demo-aerotrace`, for local use only).

Reset all data: `docker compose down -v`

### A 90-second tour
1. Sign in as `engineer`. The fan rotor is selected because it has an open finding. Press **Explode**.
2. Open finding **QA-0001**. Submission is blocked, and the page says why.
3. Complete the action, open the component, and record an inspection with 1.50 mm.
4. Go back to QA-0001 and submit it with the new inspection as evidence.
5. Sign in as `reviewer` and approve it. The part in the 3D model turns green, because its status comes from the records.

## Test it
```bash
cd backend && ./mvnw verify                      # JDK 21 and Docker: unit, integration, coverage gate
cd frontend && npm ci --ignore-scripts && npx ng test --watch=false
scripts/e2e.sh                                   # full stack in a real browser, isolated from your demo data
```

## How it is built
Java 21, Spring Boot 4, PostgreSQL 17 with Flyway, Angular 22, Three.js, Tailwind CSS 4, Docker Compose.
See [architecture and data model](docs/ARCHITECTURE.md), [decisions](docs/adr), [design system](DESIGN.md) and
[third-party notices](THIRD_PARTY_NOTICES.md). The API description is at `/api/docs/ui` after signing in.

Developed by Alexander Yordanov with AI assistance (Claude Code). No licence has been chosen yet, so all rights are reserved.
