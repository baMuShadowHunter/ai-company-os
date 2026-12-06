-- The runtime may read only membership rows belonging to the verified tenant.
-- The existing tenant RLS policy (installed by 20261206000200) remains the
-- boundary; this migration does not expose the global principal registry or
-- grant membership mutation rights.
DO $prerequisite$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before tenant membership read access is granted';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'principal_memberships'
      AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'principal_memberships must have row-level security enabled before runtime read access is granted';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'principal_memberships'
      AND policyname = 'company_os_runtime_tenant_scope'
      AND roles @> ARRAY['company_os_runtime']::name[]
  ) THEN
    RAISE EXCEPTION 'tenant-scoped runtime membership policy is required before runtime read access is granted';
  END IF;
END
$prerequisite$;

GRANT SELECT ON TABLE public.principal_memberships TO company_os_runtime;
REVOKE UPDATE, DELETE ON TABLE public.principal_memberships FROM company_os_runtime;

COMMENT ON TABLE public.principal_memberships IS
  'Canonical tenant membership registry. company_os_runtime reads are constrained by company_os_runtime_tenant_scope RLS; this migration grants no membership UPDATE or DELETE rights and leaves the existing identity-provisioning INSERT boundary unchanged.';
