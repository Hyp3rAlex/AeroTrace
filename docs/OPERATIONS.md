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
