#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_migration_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" < db/proof/008-work-management-migration-bootstrap.sql
"${PSQL[@]}" < db/legacy-migrations/20261205000100_company_work_management_foundation.sql
"${PSQL[@]}" < db/proof/009-work-management-migration-assertions.sql

echo "Archived legacy tenant-scoped work-management schema proof passed (isolated test only; not part of Founder production migrations)."
