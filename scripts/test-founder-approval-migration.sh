#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os)

run_sql() {
  "${PSQL[@]}" < "$1"
}

expect_sql_failure() {
  local expected="$1"
  local file="$2"
  local output
  output="$(mktemp)"
  if "${PSQL[@]}" < "$file" >"$output" 2>&1; then
    echo "Expected PostgreSQL proof to fail for '$file', but it succeeded."
    cat "$output"
    rm -f "$output"
    exit 1
  fi
  if ! grep -F "$expected" "$output" >/dev/null; then
    echo "PostgreSQL proof '$file' failed for an unexpected reason; expected: $expected"
    cat "$output"
    rm -f "$output"
    exit 1
  fi
  rm -f "$output"
}

run_sql supabase/migrations/20261209000300_founder_actor_approval.sql
run_sql db/proof/founder-approval/001-lifecycle-assertions.sql
run_sql db/proof/founder-approval/006-ai-own-request-rls.sql

expect_sql_failure "Only a different Founder actor may decide an approval" \
  db/proof/founder-approval/002-ai-self-decision-denied.sql
expect_sql_failure "must match the exact approved action, target and payload hash" \
  db/proof/founder-approval/003-consume-payload-mismatch-denied.sql
expect_sql_failure "Founder approval payload snapshots and events are immutable" \
  db/proof/founder-approval/004-snapshot-mutation-denied.sql
expect_sql_failure "Founder approval payload snapshots and events are immutable" \
  db/proof/founder-approval/008-event-mutation-denied.sql
expect_sql_failure "violates row-level security policy" \
  db/proof/founder-approval/005-cross-workspace-write-denied.sql

echo "Founder/AI/system approval lifecycle, exact-payload consumption, immutable snapshot/event evidence, per-actor approval visibility and cross-workspace RLS proofs passed."
