#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

DB=ai_company_os_permission_catalog_rls_proof
docker exec "$POSTGRES_CONTAINER_ID" dropdb --if-exists -U postgres "$DB"
docker exec "$POSTGRES_CONTAINER_ID" createdb -U postgres "$DB"
PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$DB")

"${PSQL[@]}" <<'SQL'
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    CREATE ROLE company_os_runtime NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_backend') THEN
    CREATE ROLE company_os_backend LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
  IF NOT pg_has_role('company_os_backend', 'company_os_runtime', 'MEMBER') THEN
    GRANT company_os_runtime TO company_os_backend;
  END IF;
END;
$roles$;

CREATE TABLE public.permission_catalog (
  permission_key text PRIMARY KEY,
  description text NOT NULL,
  risk_level text NOT NULL
);
INSERT INTO public.permission_catalog VALUES
  ('projects.read', 'Read project metadata.', 'low'),
  ('tasks.read', 'Read task metadata.', 'low');

REVOKE ALL PRIVILEGES ON TABLE public.permission_catalog
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend, company_os_runtime;
GRANT SELECT ON TABLE public.permission_catalog TO company_os_runtime;
SQL

"${PSQL[@]}" < supabase/migrations/20261209000400_permission_catalog_rls_hardening.sql

"${PSQL[@]}" <<'SQL'
DO $assertions$
DECLARE
  relation_id oid := 'public.permission_catalog'::regclass;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = relation_id) THEN
    RAISE EXCEPTION 'permission_catalog RLS is not enabled';
  END IF;
  IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid = relation_id) THEN
    RAISE EXCEPTION 'permission_catalog FORCE RLS is not enabled';
  END IF;
  IF NOT has_table_privilege('company_os_runtime', relation_id, 'SELECT') THEN
    RAISE EXCEPTION 'company_os_runtime must retain SELECT';
  END IF;
  IF has_table_privilege('company_os_backend', relation_id, 'SELECT')
     OR has_table_privilege('anon', relation_id, 'SELECT')
     OR has_table_privilege('authenticated', relation_id, 'SELECT')
     OR has_table_privilege('service_role', relation_id, 'SELECT') THEN
    RAISE EXCEPTION 'A browser or backend login role has direct SELECT';
  END IF;
  IF has_table_privilege('company_os_runtime', relation_id, 'INSERT')
     OR has_table_privilege('company_os_runtime', relation_id, 'UPDATE')
     OR has_table_privilege('company_os_runtime', relation_id, 'DELETE') THEN
    RAISE EXCEPTION 'company_os_runtime must be read-only on permission_catalog';
  END IF;
END;
$assertions$;
SQL

# Backend must explicitly assume the non-login runtime role to read.
"${PSQL[@]}" <<'SQL'
BEGIN;
SET LOCAL ROLE company_os_backend;
SET LOCAL ROLE company_os_runtime;
DO $assertions$
DECLARE row_count integer;
BEGIN
  SELECT count(*) INTO row_count FROM public.permission_catalog;
  IF row_count <> 2 THEN
    RAISE EXCEPTION 'Runtime catalog read expected 2 rows, got %', row_count;
  END IF;
END;
$assertions$;
ROLLBACK;
SQL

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

cat > /tmp/company-os-permission-catalog-anon.sql <<'SQL'
SET ROLE anon;
SELECT * FROM public.permission_catalog;
SQL
cat > /tmp/company-os-permission-catalog-authenticated.sql <<'SQL'
SET ROLE authenticated;
SELECT * FROM public.permission_catalog;
SQL
cat > /tmp/company-os-permission-catalog-service.sql <<'SQL'
SET ROLE service_role;
SELECT * FROM public.permission_catalog;
SQL
cat > /tmp/company-os-permission-catalog-backend.sql <<'SQL'
SET ROLE company_os_backend;
SELECT * FROM public.permission_catalog;
SQL
cat > /tmp/company-os-permission-catalog-write.sql <<'SQL'
BEGIN;
SET LOCAL ROLE company_os_runtime;
INSERT INTO public.permission_catalog VALUES ('forbidden.write', 'No writes allowed.', 'low');
ROLLBACK;
SQL

expect_sql_failure /tmp/company-os-permission-catalog-anon.sql "permission denied for table permission_catalog"
expect_sql_failure /tmp/company-os-permission-catalog-authenticated.sql "permission denied for table permission_catalog"
expect_sql_failure /tmp/company-os-permission-catalog-service.sql "permission denied for table permission_catalog"
expect_sql_failure /tmp/company-os-permission-catalog-backend.sql "permission denied for table permission_catalog"
expect_sql_failure /tmp/company-os-permission-catalog-write.sql "permission denied for table permission_catalog"

rm -f /tmp/company-os-permission-catalog-{anon,authenticated,service,backend,write}.sql

echo "Global permission_catalog forced-RLS, runtime-only read, no-write and non-runtime denial proofs passed."
