#!/usr/bin/env bash
# Starts the API with the demo profile against the Compose database. Needs: docker compose up -d --wait db
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
if [ -z "${JAVA_HOME:-}" ]; then JAVA_HOME=$(ls -d "$HOME"/.jdks/jdk-21* 2>/dev/null | tail -1) || true; export JAVA_HOME; fi
[ -f backend/target/aerotrace-api.jar ] || (cd backend && ./mvnw -q -B package -DskipTests)
SPRING_PROFILES_ACTIVE=demo exec "${JAVA_HOME:+$JAVA_HOME/bin/}java" -jar backend/target/aerotrace-api.jar
