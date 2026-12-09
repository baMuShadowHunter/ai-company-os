-- Canonical human identity and organization membership foundation.
-- No user or organization is seeded: existing Auth accounts are not implicitly
-- promoted to Founder, and membership must be explicitly provisioned.

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizations_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT organizations_display_name_nonblank CHECK (length(btrim(display_name)) > 0)
);

CREATE TABLE IF NOT EXISTS public.principals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_type text NOT NULL
    CHECK (principal_type IN ('human', 'agent', 'service', 'runtime_worker')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'revoked', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.human_users (
  principal_id uuid PRIMARY KEY REFERENCES public.principals(id) ON DELETE RESTRICT,
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.principal_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES public.principals(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'revoked')),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT principal_memberships_validity CHECK (valid_until IS NULL OR valid_until > valid_from),
  CONSTRAINT principal_memberships_principal_org_unique UNIQUE (principal_id, organization_id)
);

CREATE INDEX IF NOT EXISTS principal_memberships_org_status_idx
  ON public.principal_memberships (organization_id, status, principal_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_identity_reader') THEN
    CREATE ROLE company_identity_reader NOLOGIN NOINHERIT;
  END IF;
END
$$;

REVOKE ALL ON TABLE
  public.organizations,
  public.principals,
  public.human_users,
  public.principal_memberships
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO company_identity_reader;
GRANT SELECT ON TABLE
  public.organizations,
  public.principals,
  public.human_users,
  public.principal_memberships
TO company_identity_reader;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.human_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principal_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_identity_reader_human_mapping
  ON public.human_users;
CREATE POLICY company_identity_reader_human_mapping
  ON public.human_users
  FOR SELECT TO company_identity_reader
  USING (
    auth_user_id = nullif(current_setting('app.verified_auth_user_id', true), '')::uuid
  );

DROP POLICY IF EXISTS company_identity_reader_principal
  ON public.principals;
CREATE POLICY company_identity_reader_principal
  ON public.principals
  FOR SELECT TO company_identity_reader
  USING (
    EXISTS (
      SELECT 1
      FROM public.human_users AS human
      WHERE human.principal_id = principals.id
        AND human.auth_user_id =
          nullif(current_setting('app.verified_auth_user_id', true), '')::uuid
    )
  );

DROP POLICY IF EXISTS company_identity_reader_membership
  ON public.principal_memberships;
CREATE POLICY company_identity_reader_membership
  ON public.principal_memberships
  FOR SELECT TO company_identity_reader
  USING (
    principal_id =
      nullif(current_setting('app.authenticated_principal_id', true), '')::uuid
  );

DROP POLICY IF EXISTS company_identity_reader_organization
  ON public.organizations;
CREATE POLICY company_identity_reader_organization
  ON public.organizations
  FOR SELECT TO company_identity_reader
  USING (
    EXISTS (
      SELECT 1
      FROM public.principal_memberships AS membership
      WHERE membership.organization_id = organizations.id
        AND membership.principal_id =
          nullif(current_setting('app.authenticated_principal_id', true), '')::uuid
        AND membership.status = 'active'
        AND membership.valid_from <= CURRENT_TIMESTAMP
        AND (membership.valid_until IS NULL OR membership.valid_until > CURRENT_TIMESTAMP)
    )
  );

COMMENT ON TABLE public.organizations IS
  'Tenant root for the personal AI Company OS; membership is explicit and server-verified.';
COMMENT ON TABLE public.principals IS
  'Canonical human, agent, service and runtime-worker identities; display names are never authority.';
COMMENT ON TABLE public.human_users IS
  'Explicit mapping from Supabase Auth user IDs to canonical human principals; no implicit account promotion.';
COMMENT ON TABLE public.principal_memberships IS
  'Current organization membership and validity window used by the server-side identity boundary.';
