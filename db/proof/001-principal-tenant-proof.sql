-- Disposable PostgreSQL proof schema. Not a production migration.
CREATE TYPE public.principal_kind AS ENUM (
  'human',
  'agent',
  'service',
  'runtime_worker'
);

CREATE TYPE public.principal_status AS ENUM (
  'active',
  'suspended',
  'revoked',
  'archived'
);

CREATE TYPE public.membership_status AS ENUM (
  'active',
  'suspended',
  'revoked'
);

CREATE TYPE public.project_status AS ENUM ('active', 'archived');

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL
);

CREATE TABLE public.principals (
  id uuid PRIMARY KEY,
  kind public.principal_kind NOT NULL,
  status public.principal_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL
);

CREATE TABLE public.human_users (
  principal_id uuid PRIMARY KEY
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  display_name text NOT NULL
);

CREATE TABLE public.agent_identities (
  principal_id uuid PRIMARY KEY
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  agent_key text NOT NULL UNIQUE
);

CREATE TABLE public.service_principals (
  principal_id uuid PRIMARY KEY
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  service_key text NOT NULL UNIQUE
);

CREATE TABLE public.runtime_workers (
  principal_id uuid PRIMARY KEY
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  UNIQUE (execution_attempt_id, generation)
);

CREATE FUNCTION public.assert_principal_has_matching_subtype(p_principal_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_kind public.principal_kind;
  v_count integer;
BEGIN
  SELECT kind
    INTO v_kind
    FROM public.principals
   WHERE id = p_principal_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT count(*)
    INTO v_count
    FROM (
      SELECT principal_id FROM public.human_users WHERE principal_id = p_principal_id
      UNION ALL
      SELECT principal_id FROM public.agent_identities WHERE principal_id = p_principal_id
      UNION ALL
      SELECT principal_id FROM public.service_principals WHERE principal_id = p_principal_id
      UNION ALL
      SELECT principal_id FROM public.runtime_workers WHERE principal_id = p_principal_id
    ) AS subtype_rows;

  IF v_count <> 1 THEN
    RAISE EXCEPTION
      'principal % must have exactly one subtype row (found %)',
      p_principal_id, v_count
      USING ERRCODE = '23514';
  END IF;

  IF
    (v_kind = 'human' AND NOT EXISTS (
      SELECT 1 FROM public.human_users WHERE principal_id = p_principal_id
    ))
    OR
    (v_kind = 'agent' AND NOT EXISTS (
      SELECT 1 FROM public.agent_identities WHERE principal_id = p_principal_id
    ))
    OR
    (v_kind = 'service' AND NOT EXISTS (
      SELECT 1 FROM public.service_principals WHERE principal_id = p_principal_id
    ))
    OR
    (v_kind = 'runtime_worker' AND NOT EXISTS (
      SELECT 1 FROM public.runtime_workers WHERE principal_id = p_principal_id
    ))
  THEN
    RAISE EXCEPTION
      'principal % subtype kind does not match registry kind %',
      p_principal_id, v_kind
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE FUNCTION public.check_principal_subtype_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'principals' THEN
    PERFORM public.assert_principal_has_matching_subtype(NEW.id);
  ELSE
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
      PERFORM public.assert_principal_has_matching_subtype(OLD.principal_id);
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
      PERFORM public.assert_principal_has_matching_subtype(NEW.principal_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER principals_subtype_integrity
AFTER INSERT OR UPDATE OF kind ON public.principals
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_principal_subtype_trigger();

CREATE CONSTRAINT TRIGGER human_users_subtype_integrity
AFTER INSERT OR UPDATE OR DELETE ON public.human_users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_principal_subtype_trigger();

CREATE CONSTRAINT TRIGGER agent_identities_subtype_integrity
AFTER INSERT OR UPDATE OR DELETE ON public.agent_identities
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_principal_subtype_trigger();

CREATE CONSTRAINT TRIGGER service_principals_subtype_integrity
AFTER INSERT OR UPDATE OR DELETE ON public.service_principals
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_principal_subtype_trigger();

CREATE CONSTRAINT TRIGGER runtime_workers_subtype_integrity
AFTER INSERT OR UPDATE OR DELETE ON public.runtime_workers
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_principal_subtype_trigger();

CREATE TABLE public.principal_memberships (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL
    REFERENCES public.organizations(id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  status public.membership_status NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  revoked_at timestamptz,
  UNIQUE (organization_id, principal_id),
  CHECK (valid_until IS NULL OR valid_until > valid_from),
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);

CREATE TABLE public.projects (
  id uuid NOT NULL,
  organization_id uuid NOT NULL
    REFERENCES public.organizations(id) ON DELETE RESTRICT,
  key text NOT NULL,
  name text NOT NULL,
  owner_principal_id uuid NOT NULL,
  created_by_principal_id uuid NOT NULL,
  status public.project_status NOT NULL DEFAULT 'active',
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, key),
  CHECK (char_length(key) BETWEEN 1 AND 48),
  CHECK (
    key ~ '^[a-z0-9]+(-[a-z0-9]+)*'
    AND key !~ '[^a-z0-9-]'
    AND right(key, 1) ~ '[a-z0-9]'
    AND key !~ '--'
  ),
  CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT projects_owner_membership_fk
    FOREIGN KEY (organization_id, owner_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT,
  CONSTRAINT projects_creator_membership_fk
    FOREIGN KEY (organization_id, created_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT
);

CREATE INDEX principal_memberships_principal_idx
  ON public.principal_memberships(principal_id);

CREATE INDEX projects_owner_idx
  ON public.projects(organization_id, owner_principal_id);

CREATE ROLE company_os_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_app_login LOGIN INHERIT PASSWORD 'runtime-test-password' NOSUPERUSER NOBYPASSRLS;
GRANT company_os_runtime TO company_os_app_login;
GRANT CONNECT ON DATABASE ai_company_os TO company_os_app_login;
CREATE ROLE company_os_schema_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_identity_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_identity_login LOGIN INHERIT PASSWORD 'identity-test-password' NOSUPERUSER NOBYPASSRLS;
GRANT company_os_identity_runtime TO company_os_identity_login;
GRANT CONNECT ON DATABASE ai_company_os TO company_os_identity_login;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations FORCE ROW LEVEL SECURITY;
CREATE POLICY organizations_tenant_scope
  ON public.organizations
  USING (
    id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

ALTER TABLE public.principal_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principal_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY principal_memberships_tenant_scope
  ON public.principal_memberships
  FOR ALL TO company_os_runtime
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

-- The identity lookup role can read only membership rows for the principal
-- established by the trusted verifier. It has no access to the principal
-- registry, organizations or project data.
CREATE POLICY principal_memberships_identity_lookup
  ON public.principal_memberships
  FOR SELECT TO company_os_identity_runtime
  USING (
    principal_id = nullif(
      current_setting('app.authenticated_principal_id', true), ''
    )::uuid
  );

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;
CREATE POLICY projects_tenant_scope
  ON public.projects
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

GRANT USAGE ON SCHEMA public TO company_os_runtime;
GRANT USAGE ON SCHEMA public TO company_os_schema_owner;
GRANT USAGE ON SCHEMA public TO company_os_identity_runtime;

-- A non-superuser, non-BYPASSRLS table owner proves FORCE ROW LEVEL SECURITY.
ALTER TABLE public.organizations OWNER TO company_os_schema_owner;
ALTER TABLE public.principal_memberships OWNER TO company_os_schema_owner;
ALTER TABLE public.projects OWNER TO company_os_schema_owner;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.organizations, public.principal_memberships, public.projects
  TO company_os_runtime;
GRANT SELECT ON public.principal_memberships TO company_os_identity_runtime;

-- Global principal registry and subtype tables are deliberately not granted to
-- the generic tenant runtime role. A dedicated identity module must own access.
),
  CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT projects_owner_membership_fk
    FOREIGN KEY (organization_id, owner_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT,
  CONSTRAINT projects_creator_membership_fk
    FOREIGN KEY (organization_id, created_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT
);

CREATE INDEX principal_memberships_principal_idx
  ON public.principal_memberships(principal_id);

CREATE INDEX projects_owner_idx
  ON public.projects(organization_id, owner_principal_id);

CREATE ROLE company_os_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_app_login LOGIN INHERIT PASSWORD 'runtime-test-password' NOSUPERUSER NOBYPASSRLS;
GRANT company_os_runtime TO company_os_app_login;
GRANT CONNECT ON DATABASE ai_company_os TO company_os_app_login;
CREATE ROLE company_os_schema_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_identity_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE company_os_identity_login LOGIN INHERIT PASSWORD 'identity-test-password' NOSUPERUSER NOBYPASSRLS;
GRANT company_os_identity_runtime TO company_os_identity_login;
GRANT CONNECT ON DATABASE ai_company_os TO company_os_identity_login;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations FORCE ROW LEVEL SECURITY;
CREATE POLICY organizations_tenant_scope
  ON public.organizations
  USING (
    id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

ALTER TABLE public.principal_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principal_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY principal_memberships_tenant_scope
  ON public.principal_memberships
  FOR ALL TO company_os_runtime
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

-- The identity lookup role can read only membership rows for the principal
-- established by the trusted verifier. It has no access to the principal
-- registry, organizations or project data.
CREATE POLICY principal_memberships_identity_lookup
  ON public.principal_memberships
  FOR SELECT TO company_os_identity_runtime
  USING (
    principal_id = nullif(
      current_setting('app.authenticated_principal_id', true), ''
    )::uuid
  );

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;
CREATE POLICY projects_tenant_scope
  ON public.projects
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

GRANT USAGE ON SCHEMA public TO company_os_runtime;
GRANT USAGE ON SCHEMA public TO company_os_schema_owner;
GRANT USAGE ON SCHEMA public TO company_os_identity_runtime;

-- A non-superuser, non-BYPASSRLS table owner proves FORCE ROW LEVEL SECURITY.
ALTER TABLE public.organizations OWNER TO company_os_schema_owner;
ALTER TABLE public.principal_memberships OWNER TO company_os_schema_owner;
ALTER TABLE public.projects OWNER TO company_os_schema_owner;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.organizations, public.principal_memberships, public.projects
  TO company_os_runtime;
GRANT SELECT ON public.principal_memberships TO company_os_identity_runtime;

-- Global principal registry and subtype tables are deliberately not granted to
-- the generic tenant runtime role. A dedicated identity module must own access.
