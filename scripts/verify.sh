#!/usr/bin/env bash
# Runs every local check, then writes evidence/local-<time>.json from the reports. Failures are recorded, not hidden.
# scripts/verify.sh            full run
# scripts/verify.sh --import   also imports the result into http://localhost:8088
set -uo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME=${JAVA_HOME:-$(ls -d ~/.jdks/jdk-21* 2>/dev/null | tail -1)} NG_CLI_ANALYTICS=false
OUT=evidence; mkdir -p $OUT/logs
CLEAN=$([ -z "$(git status --porcelain)" ] && echo true || echo false)
rm -f $OUT/logs/*.stage
# JaCoCo appends to its data file, so results of earlier runs have to go first
rm -rf backend/target/jacoco.exec backend/target/surefire-reports backend/target/failsafe-reports backend/target/site frontend/test-results

step() { # step <stage> <command...>: records exit status and duration
  local stage=$1 start end result; shift
  start=$(date +%s%3N)
  if "$@" > "$OUT/logs/$stage.log" 2>&1; then result=success; else result=failure; fi
  end=$(date +%s%3N)
  echo "$stage=$result:$((end - start))" > "$OUT/logs/$stage.stage"   # a file, because stages run in subshells
  echo "$stage: $result ($(((end - start) / 1000)) s)"
  [ $result = success ]
}
build() { (cd backend && ./mvnw -B -q test-compile) && (cd frontend && npx ng build); }
frontend_tests() {
  (cd frontend && npm run -s format:check && npx ng test --watch=false --reporters=default --reporters=junit --output-file=test-results/frontend.xml)
}
coverage_gate() { (cd backend && ./mvnw -B jacoco:check@gate); }

backend_stages() {
  local bad=0
  step UNIT_TESTS bash -c 'cd backend && ./mvnw -B test' || bad=1
  step INTEGRATION_TESTS bash -c 'cd backend && ./mvnw -B verify -DskipUnitTests=true -Djacoco.haltOnFailure=false' || bad=1
  step QUALITY_GATE coverage_gate || bad=1
  return $bad
}

FAILED=0
if step BUILD build; then
  # backend and frontend are independent; the browser tests run alone, because load distorts them
  backend_stages & BACKEND=$!
  step FRONTEND_TESTS frontend_tests || FAILED=1
  wait $BACKEND || FAILED=1
  cp frontend/test-results/frontend.xml $OUT/frontend.xml 2>/dev/null
  # built as the images of the separate test stack of scripts/e2e.sh, so the demo's images (project aerotrace) keep
  # their tags; the passwords only satisfy compose.yaml and are not stored in the images
  if step CONTAINER_BUILD env COMPOSE_PROJECT_NAME=aerotrace-e2e AEROTRACE_DB_PASSWORD=e2e-only AEROTRACE_DEMO_PASSWORD=e2e-only docker compose build
  then step E2E_TESTS scripts/e2e.sh || FAILED=1; else FAILED=1; fi
else
  FAILED=1
fi
STAGES=()
for f in $OUT/logs/*.stage; do STAGES+=(--stage "$(cat "$f")"); done

FILE=$OUT/local-$(date -u +%Y%m%dT%H%M%SZ).json
python3 scripts/collect_evidence.py --source LOCAL --environment "Local, $(uname -s) $(uname -m), $(node --version | sed 's/^/Node /'), Java 21" \
  --commit "$(git rev-parse HEAD)" --branch "$(git branch --show-current)" --clean "$CLEAN" "${STAGES[@]}" \
  --backend-unit backend/target/surefire-reports --backend-integration backend/target/failsafe-reports --jacoco backend/target/site/jacoco/jacoco.xml \
  --gate backend/pom.xml \
  --frontend $OUT/frontend.xml --e2e frontend/test-results/junit.xml --out "$FILE" || FAILED=1
rm -f $OUT/frontend.xml
if [ "${1:-}" = --import ]; then python3 scripts/import_evidence.py "$FILE" || FAILED=1; fi
exit $FAILED
