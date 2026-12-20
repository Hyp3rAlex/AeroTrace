# AeroTrace

Engineering assurance and traceability demonstrator (synthetic civil data only). Read `docs/STATUS.md` first, then
`docs/PLAN.md`. The full brief is `docs/MASTER_SPEC.md`; open it only for details.

## Commands
- Whole demo: `cp .env.example .env && docker compose up -d --build --wait`, then http://localhost:8088
- Backend tests and coverage gate: `cd backend && JAVA_HOME=$(ls -d ~/.jdks/jdk-21*) ./mvnw verify` (needs Docker)
- Frontend: `cd frontend && npx ng test --watch=false`, `npx ng build`, `npm run format`
- Every check plus evidence file: `scripts/verify.sh [--import]`; demo stack: `scripts/demo.sh`
- End to end, isolated stack: `scripts/e2e.sh [filter]`
- Development: `docker compose up -d --wait db`, `scripts/dev-api.sh`, `cd frontend && npx ng serve` (port 4200)

## Rules
- Install npm packages with `--ignore-scripts` and exact versions. Keep `@playwright/test` on the version that matches
  the installed browser (1.65.2 = Chromium 1255).
- Schema changes only as new Flyway migrations. Never edit `V1` once it is released.
- Business rules live in the backend (`FindingWorkflow`, `ComponentStatus`, `Inspection`). The UI shows what the API reports.
- Every write records an audit event in the same transaction. Inspections are never edited.
- `asset_component.mesh_key` must equal the mesh group name in `turbofan-model.ts`.
- Follow `DESIGN.md`. No PrimeNG (ADR 0002). Status always has text, never colour alone.
- No real MTU data, logos, military content or certification claims. No invented test results or metrics.
- Ask before pushing, publishing, spending money or adding third-party assets.
- At each checkpoint: run the tests, update `docs/STATUS.md`, commit locally.
