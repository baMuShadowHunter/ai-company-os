#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_approval_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" < db/proof/approval/001-bootstrap.sql
"${PSQL[@]}" < supabase/migrations/20261205000200_company_approval_foundation.sql
"${PSQL[@]}" < db/proof/approval/002-assertions.sql

echo "Approval schema, immutable payload/event evidence, tenant RLS and runtime grants passed."
