-- The permission catalog is a global, read-only lookup table.
-- Only the trusted PostgreSQL runtime role needs to read it. No browser/API
-- role and no database login gets direct access.
--
-- The prior migration revoked direct privileges from anon/authenticated/
-- service_role/backend and granted SELECT to company_os_runtime, but did not
-- enable RLS. Force RLS as a second boundary and express that same intended
-- read path as a narrow policy.

ALTER TABLE public.permission_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_catalog FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_os_runtime_permission_catalog_read
  ON public.permission_catalog;

CREATE POLICY company_os_runtime_permission_catalog_read
  ON public.permission_catalog
  FOR SELECT
  TO company_os_runtime
  USING (true);

REVOKE ALL PRIVILEGES ON TABLE public.permission_catalog
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend;

GRANT SELECT ON TABLE public.permission_catalog
  TO company_os_runtime;

COMMENT ON TABLE public.permission_catalog IS
  'Global read-only permission vocabulary. Accessible only to company_os_runtime through forced row-level security.';
