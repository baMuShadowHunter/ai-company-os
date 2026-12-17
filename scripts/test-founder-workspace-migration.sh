#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os)

run_sql() {
  "${PSQL[@]}" < "$1"
}

expect_rls_denial() {
  local sql_file="$1"
  local label="$2"
  local output
  output="$(mktemp)"
  if "${PSQL[@]}" < "$sql_file" >"$output" 2>&1; then
    echo "Expected $label to fail, but it succeeded."
    cat "$output"
    rm -f "$output"
    exit 1
  fi
  if ! grep -F "violates row-level security policy" "$output" >/dev/null; then
    echo "$label failed for an unexpected reason."
    cat "$output"
    rm -f "$output"
    exit 1
  fi
  rm -f "$output"
}

run_sql db/proof/founder-workspace/001-backend-role.sql
run_sql supabase/migrations/20261209000100_founder_workspace_foundation.sql
run_sql supabase/migrations/20261209000200_founder_workspace_document.sql
run_sql db/proof/founder-workspace/003-schema-owner-membership-cleanup.sql
run_sql db/proof/founder-workspace/002-assertions.sql

expect_rls_denial db/proof/founder-workspace/negative/001-cross-workspace-write.sql "cross-workspace Planner write"
expect_rls_denial db/proof/founder-workspace/negative/002-cross-workspace-document-write.sql "cross-workspace workspace-document write"

echo "Founder singleton workspace, Planner and workspace-document RLS, bootstrap grants, lossless JSONB round-trip, optimistic versions and cross-workspace denial proofs passed."
