#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_workspace_import_execution_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" < db/proof/approval/001-bootstrap.sql
"${PSQL[@]}" < db/proof/workspace-import-execution/001-principal-bootstrap.sql
"${PSQL[@]}" < supabase/migrations/20261205000100_company_work_management_foundation.sql
"${PSQL[@]}" < supabase/migrations/20261205000200_company_approval_foundation.sql
"${PSQL[@]}" < supabase/migrations/20261205000300_workspace_import_ledger.sql
"${PSQL[@]}" < supabase/migrations/20261205000400_manager_approval_request_permission.sql
"${PSQL[@]}" < supabase/migrations/20261206000100_workspace_import_execution_authorization.sql
"${PSQL[@]}" < supabase/migrations/20261206000200_company_runtime_identity_scope.sql
"${PSQL[@]}" < supabase/migrations/20261206000300_workspace_import_service_principal_lock.sql
"${PSQL[@]}" < db/proof/workspace-import-execution/002-resource-grants.sql
"${PSQL[@]}" < supabase/migrations/20261206000400_workspace_import_service_principal_subtype.sql
"${PSQL[@]}" < supabase/migrations/20261206000500_company_runtime_membership_read.sql
"${PSQL[@]}" < supabase/migrations/20261206000600_lock_active_tenant_principals.sql

DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/$DB" node --test test/postgres-workspace-import-execution.integration.test.mjs

echo "Real PostgreSQL workspace import execution, replay, concurrency and rollback proofs passed."
