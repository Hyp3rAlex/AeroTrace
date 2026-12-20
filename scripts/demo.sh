#!/usr/bin/env bash
# Builds and starts the demo stack on http://localhost:8088 and tells it which commit it runs. Existing data is kept.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env
# with uncommitted changes no commit describes the running version
if [ -z "$(git status --porcelain)" ]; then AEROTRACE_REVISION=$(git rev-parse HEAD); else AEROTRACE_REVISION=; fi
export AEROTRACE_REVISION
docker compose up -d --build --wait
