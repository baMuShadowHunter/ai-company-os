#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_approval_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" < db/proof/approval/001-bootstrap.sql
"${PSQL[@]}" < db/legacy-migrations/20261205000100_company_work_management_foundation.sql
"${PSQL[@]}" < db/legacy-migrations/20261205000200_company_approval_foundation.sql
"${PSQL[@]}" < db/legacy-migrations/20261205000300_workspace_import_ledger.sql
"${PSQL[@]}" < db/legacy-migrations/20261205000400_manager_approval_request_permission.sql
"${PSQL[@]}" < db/proof/approval/002-assertions.sql
"${PSQL[@]}" < db/proof/approval/003-import-ledger-assertions.sql

echo "Archived legacy tenant-scoped approval/import-ledger schema proofs passed (isolated tests only; not part of Founder production migrations)."
