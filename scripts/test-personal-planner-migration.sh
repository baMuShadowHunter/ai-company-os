#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_personal_planner_migration_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" < db/proof/010-personal-planner-migration-bootstrap.sql
"${PSQL[@]}" < supabase/migrations/20261208000100_personal_planner_cloud_sync.sql
"${PSQL[@]}" < db/proof/011-personal-planner-migration-assertions.sql

DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/$DB" \
  node --test test/postgres/personal-planner-repository.integration.test.mjs

echo "Personal Planner owner-scoped RLS, RBAC grants, repository persistence/CAS, cross-principal isolation and tenant isolation proofs passed."
