-- Founder-only persistence foundation.
-- This migration is additive and belongs to the new private schema. It does not
-- alter, seed, or repurpose the legacy public organizations/principal_memberships
-- model. Do not apply it to production until the full migration/import review.

DO $roles$
DECLARE
  backend_can_login boolean;
  backend_bypass_rls boolean;
  runtime_can_login boolean;
  runtime_bypass_rls boolean;
  schema_owner_can_login boolean;
  schema_owner_is_superuser boolean;
  schema_owner_bypass_rls boolean;
  backend_can_set_runtime boolean;
BEGIN
  SELECT rolcanlogin, rolbypassrls
    INTO backend_can_login, backend_bypass_rls
    FROM pg_roles WHERE rolname = 'company_os_backend';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'company_os_backend role is required';
  END IF;

  SELECT rolcanlogin, rolbypassrls
    INTO runtime_can_login, runtime_bypass_rls
    FROM pg_roles WHERE rolname = 'company_os_runtime';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'company_os_runtime role is required';
  END IF;

  SELECT rolcanlogin, rolsuper, rolbypassrls
    INTO schema_owner_can_login, schema_owner_is_superuser, schema_owner_bypass_rls
    FROM pg_roles WHERE rolname = 'company_os_schema_owner';
  IF NOT FOUND THEN
    EXECUTE 'CREATE ROLE company_os_schema_owner NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS';
    SELECT rolcanlogin, rolsuper, rolbypassrls
      INTO schema_owner_can_login, schema_owner_is_superuser, schema_owner_bypass_rls
      FROM pg_roles WHERE rolname = 'company_os_schema_owner';
  END IF;
  IF schema_owner_can_login OR schema_owner_is_superuser OR schema_owner_bypass_rls THEN
    RAISE EXCEPTION 'company_os_schema_owner must be NOLOGIN, NOSUPERUSER and NOBYPASSRLS';
  END IF;

  IF NOT backend_can_login OR backend_bypass_rls THEN
    RAISE EXCEPTION 'company_os_backend must be a login role without BYPASSRLS';
  END IF;
  IF runtime_can_login OR runtime_bypass_rls THEN
    RAISE EXCEPTION 'company_os_runtime must be a NOLOGIN role without BYPASSRLS';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM pg_auth_members m
      JOIN pg_roles granted ON granted.oid = m.roleid
      JOIN pg_roles member ON member.oid = m.member
     WHERE granted.rolname = 'company_os_runtime'
       AND member.rolname = 'company_os_backend'
  ) INTO backend_can_set_runtime;
  IF NOT backend_can_set_runtime THEN
    RAISE EXCEPTION 'company_os_backend must be able to SET ROLE company_os_runtime';
  END IF;
END;
$roles$;

-- postgres has CREATEROLE but is not a superuser on Supabase. Temporarily
-- grant membership so it can create/own the private schema and tables under
-- the dedicated non-login owner role; revoke that membership at the end.
GRANT company_os_schema_owner TO postgres;
CREATE SCHEMA IF NOT EXISTS company_os AUTHORIZATION company_os_schema_owner;
ALTER SCHEMA company_os OWNER TO company_os_schema_owner;
REVOKE ALL ON SCHEMA company_os FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA company_os TO company_os_backend, company_os_runtime;

SET ROLE company_os_schema_owner;

CREATE TABLE IF NOT EXISTS company_os.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL DEFAULT true CHECK (singleton_key IS TRUE),
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (singleton_key)
);

CREATE TABLE IF NOT EXISTS company_os.actors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES company_os.workspaces(id) ON DELETE RESTRICT,
  actor_kind text NOT NULL CHECK (actor_kind IN ('founder', 'ai_employee', 'system')),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'planned', 'suspended', 'retired')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (workspace_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS company_os_one_founder_actor_per_workspace
  ON company_os.actors (workspace_id)
  WHERE actor_kind = 'founder';

CREATE INDEX IF NOT EXISTS company_os_actors_workspace_kind_status_idx
  ON company_os.actors (workspace_id, actor_kind, status);

CREATE TABLE IF NOT EXISTS company_os.personal_planner_documents (
  workspace_id uuid PRIMARY KEY REFERENCES company_os.workspaces(id) ON DELETE RESTRICT,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by_actor_id uuid NOT NULL,
  updated_by_actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (
    CASE WHEN jsonb_typeof(items) = 'array'
      THEN jsonb_array_length(items) <= 2000
      ELSE false
    END
  ),
  FOREIGN KEY (workspace_id, created_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, updated_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT
);

-- The workspace and Founder actor are system bootstrap records. IDs are created
-- by PostgreSQL, not copied from browser storage or supplied by a client.
INSERT INTO company_os.workspaces (singleton_key)
VALUES (true)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO company_os.actors (workspace_id, actor_kind, display_name, status)
SELECT workspace.id, 'founder', 'Founder', 'active'
  FROM company_os.workspaces AS workspace
 WHERE workspace.singleton_key IS TRUE
ON CONFLICT (workspace_id) WHERE actor_kind = 'founder' DO NOTHING;

ALTER TABLE company_os.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.workspaces FORCE ROW LEVEL SECURITY;
ALTER TABLE company_os.actors ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.actors FORCE ROW LEVEL SECURITY;
ALTER TABLE company_os.personal_planner_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.personal_planner_documents FORCE ROW LEVEL SECURITY;

-- The dedicated schema owner is NOLOGIN/NOBYPASSRLS and is used only by
-- migration/bootstrap maintenance. FORCE RLS also applies to table owners,
-- so actor seeding in later migrations needs this narrow role-only policy.
-- company_os_backend and company_os_runtime are not members of this role.
CREATE POLICY company_os_schema_owner_workspace_maintenance
  ON company_os.workspaces
  FOR SELECT TO company_os_schema_owner
  USING (singleton_key IS TRUE);

CREATE POLICY company_os_schema_owner_actor_maintenance
  ON company_os.actors
  FOR ALL TO company_os_schema_owner
  USING (true)
  WITH CHECK (true);

CREATE POLICY company_os_runtime_workspace_read
  ON company_os.workspaces
  FOR SELECT TO company_os_runtime
  USING (id = nullif(current_setting('app.workspace_id', true), '')::uuid);

CREATE POLICY company_os_runtime_actor_read
  ON company_os.actors
  FOR SELECT TO company_os_runtime
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

CREATE POLICY company_os_runtime_planner_owner
  ON company_os.personal_planner_documents
  FOR ALL TO company_os_runtime
  USING (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.actors AS actor
       WHERE actor.workspace_id = personal_planner_documents.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.actor_kind = 'founder'
         AND actor.status = 'active'
    )
  )
  WITH CHECK (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.actors AS actor
       WHERE actor.workspace_id = personal_planner_documents.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.actor_kind = 'founder'
         AND actor.status = 'active'
    )
  );

RESET ROLE;

-- The API login can only resolve the singleton IDs through this fixed,
-- read-only SECURITY DEFINER bootstrap function. It cannot read the tables
-- directly. The function is in an unexposed schema with a fixed search_path.
CREATE OR REPLACE FUNCTION company_os.bootstrap_founder_context()
RETURNS TABLE (workspace_id uuid, founder_actor_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, company_os
AS $function$
  SELECT workspace.id, actor.id
    FROM company_os.workspaces AS workspace
    JOIN company_os.actors AS actor
      ON actor.workspace_id = workspace.id
   WHERE workspace.singleton_key IS TRUE
     AND actor.actor_kind = 'founder'
     AND actor.status = 'active';
$function$;

ALTER FUNCTION company_os.bootstrap_founder_context() OWNER TO postgres;

REVOKE ALL ON ALL TABLES IN SCHEMA company_os
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA company_os
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend;
REVOKE ALL ON FUNCTION company_os.bootstrap_founder_context()
  FROM PUBLIC, anon, authenticated, service_role, company_os_runtime;
GRANT EXECUTE ON FUNCTION company_os.bootstrap_founder_context()
  TO company_os_backend;

GRANT SELECT ON company_os.workspaces, company_os.actors
  TO company_os_runtime;
GRANT SELECT, INSERT, UPDATE ON company_os.personal_planner_documents
  TO company_os_runtime;

REVOKE DELETE ON company_os.personal_planner_documents
  FROM company_os_runtime;

COMMENT ON SCHEMA company_os IS
  'Private Founder-only application data. Not exposed through Supabase client APIs.';
COMMENT ON TABLE company_os.workspaces IS
  'Database-enforced singleton workspace for the personal AI Company OS; not a tenant-provisioning table.';
COMMENT ON TABLE company_os.actors IS
  'Stable internal actor identities: Founder, AI employee definitions and system actors. Not login accounts or organization memberships.';
COMMENT ON TABLE company_os.personal_planner_documents IS
  'Versioned Planner document scoped to the single Founder workspace; actor columns are provenance, not ownership memberships.';
COMMENT ON FUNCTION company_os.bootstrap_founder_context() IS
  'Read-only server bootstrap for the singleton Founder workspace and active Founder actor; executable only by company_os_backend.';

REVOKE company_os_schema_owner FROM postgres;
