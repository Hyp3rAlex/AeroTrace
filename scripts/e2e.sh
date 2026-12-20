#!/usr/bin/env bash
# End-to-end tests against a separate, freshly seeded container stack. Your demo data is not touched.
# Extra arguments go to Playwright, e.g. scripts/e2e.sh golden-path
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME=aerotrace-e2e AEROTRACE_DB_PORT=5533 AEROTRACE_WEB_PORT=8188
export AEROTRACE_DB_PASSWORD=e2e-only AEROTRACE_DEMO_PASSWORD=e2e-only
trap 'code=$?; [ $code -eq 0 ] || docker compose logs --tail 60 api; docker compose down -v --remove-orphans; exit $code' EXIT
docker compose up -d --build --wait
cd frontend
E2E_BASE_URL=http://localhost:8188 npx playwright test "$@"
