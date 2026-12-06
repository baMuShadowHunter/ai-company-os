#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os)

run_sql() {
  "${PSQL[@]}" < "$1"
}

run_sql db/proof/001-principal-tenant-proof.sql
run_sql supabase/migrations/20261206000200_company_runtime_identity_scope.sql
run_sql supabase/migrations/20261206000300_workspace_import_service_principal_lock.sql
run_sql supabase/migrations/20261206000400_workspace_import_service_principal_subtype.sql
run_sql supabase/migrations/20261206000500_company_runtime_membership_read.sql
run_sql supabase/migrations/20261206000600_lock_active_tenant_principals.sql
run_sql db/proof/002-seed.sql
run_sql db/proof/008-runtime-principal-authorization.sql
run_sql db/proof/009-service-principal-lock.sql
run_sql db/proof/010-approval-consumer-grant-lock.sql
run_sql db/proof/003-assertions.sql
run_sql db/proof/004-task-project-proof.sql
run_sql db/proof/005-workforce-profile-proof.sql
run_sql db/proof/006-department-directory-proof.sql
run_sql db/proof/013-seed-supabase-roles.sql
run_sql supabase/migrations/20261204000700_organization_rbac_foundation.sql
run_sql supabase/migrations/20261204000800_align_application_permissions.sql
run_sql supabase/migrations/20261205000200_company_approval_foundation.sql
run_sql supabase/migrations/20261205000400_manager_approval_request_permission.sql
run_sql supabase/migrations/20261206001000_task_readiness_decision_authorization.sql
run_sql supabase/migrations/20261206000700_company_work_plans.sql
run_sql supabase/migrations/20261206000800_company_work_plan_decisions.sql
run_sql supabase/migrations/20261206000900_company_work_plan_task_conversion.sql
run_sql db/proof/011-seed-plan-decision-authority.sql
run_sql db/proof/014-seed-task-conversion-specialist.sql
run_sql db/proof/012-company-work-plan-decision-authorization.sql
run_sql db/proof/007-company-work-plan-proof.sql

expect_sql_failure() {
  local file="$1"
  local expected="$2"
  local output
  output="$(mktemp)"

  if "${PSQL[@]}" < "$file" >"$output" 2>&1; then
    echo "Expected SQL failure but command succeeded: $file"
    cat "$output"
    rm -f "$output"
    exit 1
  fi

  if ! grep -F "$expected" "$output" >/dev/null; then
    echo "SQL failed for an unexpected reason: $file"
    cat "$output"
    rm -f "$output"
    exit 1
  fi

  rm -f "$output"
}

expect_sql_failure db/proof/negative/001-missing-subtype.sql "must have exactly one subtype row"
expect_sql_failure db/proof/negative/002-duplicate-subtype.sql "must have exactly one subtype row"
expect_sql_failure db/proof/negative/003-kind-mismatch.sql "subtype kind does not match registry kind"
expect_sql_failure db/proof/negative/004-delete-subtype.sql "must have exactly one subtype row"
expect_sql_failure db/proof/negative/005-change-principal-kind.sql "subtype kind does not match registry kind"
expect_sql_failure db/proof/negative/006-reparent-subtype.sql "must have exactly one subtype row"

echo "PostgreSQL principal, tenant, task/project, workforce profile, department directory, company plan, CEO decision and draft-task conversion proofs passed."
