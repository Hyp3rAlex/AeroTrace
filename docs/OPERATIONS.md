# Operating AeroTrace locally

Everything runs on this computer with Docker. Nothing here publishes or deploys anything.

## Start and stop
| Task | Command | Data |
|---|---|---|
| First start | `cp .env.example .env`, then `scripts/demo.sh` | creates the database with demo records |
| Update to the current code | `scripts/demo.sh` | kept; new migrations run at start |
| Stop | `docker compose stop` | kept |
| Start again | `docker compose start` | kept |
| Remove containers | `docker compose down` | kept in the volume `aerotrace_db-data` |
| **Delete all data** | `docker compose down -v` | deleted, demo data is seeded again at the next start |

`scripts/demo.sh` tells the application which commit it runs, so the Verification Center can mark evidence of other
versions as outdated. With uncommitted changes it leaves the version empty.

Open http://localhost:8088. Accounts: `engineer`, `engineer2`, `reviewer`, `admin`, password `AEROTRACE_DEMO_PASSWORD`
from `.env`. The API description is at http://localhost:8088/api/docs/ui after signing in.

## Checks
| What | Command | Needs |
|---|---|---|
| Backend unit, integration, coverage gate | `cd backend && ./mvnw verify` | JDK 21, Docker |
| Frontend tests | `cd frontend && npx ng test --watch=false` | Node 24 |
| Browser tests | `scripts/e2e.sh [filter]` | Docker |
| Everything plus evidence file | `scripts/verify.sh`, or `scripts/verify.sh --import` to load it into the demo | all of the above |
| Dependency scan | `scripts/scan_dependencies.py evidence/scan.json` | built images, internet |

`scripts/e2e.sh` starts a separate stack (`aerotrace-e2e`, port 8188) with a fresh database and removes it, including its
volume, when it ends. The demo stack and its data are not touched. If a run was interrupted, remove the leftovers with
`COMPOSE_PROJECT_NAME=aerotrace-e2e docker compose down -v` (this affects only the test stack).

After an intended visual change: `scripts/e2e.sh 00-visual --update-snapshots`, look at the new images in
`frontend/e2e/baselines`, then commit them.

## Logs
- All services: `docker compose logs -f`; one service: `docker compose logs -f api`
- Health: `docker compose ps` shows `healthy`; the API answers at `/actuator/health` inside the network.
- Database shell: `docker compose exec db psql -U aerotrace -d aerotrace`

## Troubleshooting
| Symptom | Cause and remedy |
|---|---|
| `copy .env.example to .env` | `.env` is missing: `cp .env.example .env` |
| Port 8088 or 5433 in use | set `AEROTRACE_WEB_PORT` or `AEROTRACE_DB_PORT` in `.env` |
| "The server cannot be reached" in the browser | API not ready yet or stopped: `docker compose ps`, `docker compose logs api` |
| "Too many failed sign-ins" | five wrong passwords within 15 minutes; wait, or restart the API to clear the counts |
| 3D view stays empty | the browser has no WebGL; the component list shows the same records |
| Migration error at start | a migration was changed after it ran. Released migrations must never change; add a new one |
| Browser tests fail at screenshots only | fonts or browser differ: tests expect Chromium of `@playwright/test` 1.65.2 |

## Development
`docker compose up -d --wait db`, then `scripts/dev-api.sh` (API on port 8081) and `cd frontend && npx ng serve`
(http://localhost:4200, `/api` is forwarded).

## Deployed images (24 Dec 2026, `main` at `a77bbc4`)
The demo on port 8088 was updated after the merge of pull request 37. Only the web container was rebuilt and
replaced (`docker compose build web`, then `docker compose up -d --no-deps --no-build --wait web`): there was no
backend, database or migration change since v0.4.0. The database container and its volume `aerotrace_db-data` were
not touched, and the row count of every table was the same before and after.

| Service | Image now running | Built from |
|---|---|---|
| web | `aerotrace-web:latest`, image `sha256:6ee5a6713a16cdafb6d6ec560e8cf13af6d7d3368e273de99809da711b014c09` | `frontend/` of `a77bbc4`; build stage `node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202`; base `nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce` (nginx 1.30.9, Alpine 3.24.4, built 9 Dec 2026) |
| api | image `sha256:e0a2906bce27e9988ac9a5f108fc12081b2387d45e2dbef71d1bf51661cfc077`, the v0.4.0 container, unchanged | `backend/` of v0.4.0, identical on `a77bbc4` |
| db | image `sha256:155050a92b27a9bc565c96d515182f58046ae7a4c9d6caf64a67d6a164749592`, the v0.4.0 container, unchanged | `db/` of v0.4.0, identical on `a77bbc4` |

- The web image is the one that was tested: the same Alpine package list and byte-identical served files as the image
  that `scripts/verify.sh` (commit `12af7b6`) and CI ran the end-to-end tests against. nginx 1.30.9 runs as uid 101.
  The dependency scan of those images found no known vulnerability.
- The image ids are local builds; nothing was pushed to a registry. The `apk upgrade` step means a later rebuild can
  bring newer Alpine packages. To rebuild exactly this web image, pin both `FROM` lines in `frontend/Dockerfile` to the
  digests above and remove `apk upgrade`.
- The tags `aerotrace-api:latest` (`59a9c58`) and `aerotrace-db:latest` (`3e60e85`) are rebuilds from the same
  sources, newer than the running containers. A plain `docker compose up -d` would therefore recreate the API and
  database containers from them; the data volume is kept either way.
- On 27 Dec 2026 the same containers were started again after a shutdown of the host (`docker start`, database
  first); nothing was rebuilt or recreated, and the row counts were unchanged.
- Rollback of the web container to v0.4.0: a web image built from v0.4.0 (`566f43d`) is kept as `aerotrace-web:v0.4.0-rollback` (`a27fc76`); tag it
  `aerotrace-web:latest` and run `docker compose up -d --no-deps --no-build web`.
