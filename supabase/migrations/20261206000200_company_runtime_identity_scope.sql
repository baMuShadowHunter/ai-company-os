-- Tenant-scoped runtime membership reads, without exposing the global principal registry.
ALTER TABLE public.principal_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS company_os_runtime_tenant_scope ON public.principal_memberships;
CREATE POLICY company_os_runtime_tenant_scope ON public.principal_memberships FOR ALL TO company_os_runtime
  USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);

CREATE OR REPLACE FUNCTION public.company_os_is_active_tenant_principal(p_organization_id uuid, p_principal_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(nullif(current_setting('app.organization_id', true), '')::uuid = p_organization_id AND EXISTS (
    SELECT 1 FROM public.principals AS principal
    JOIN public.principal_memberships AS membership ON membership.principal_id = principal.id
    WHERE principal.id = p_principal_id AND principal.status = 'active'
      AND membership.organization_id = p_organization_id AND membership.status = 'active'
      AND membership.valid_from <= CURRENT_TIMESTAMP
      AND (membership.valid_until IS NULL OR membership.valid_until > CURRENT_TIMESTAMP)
  ), false);
$function$;

REVOKE ALL ON FUNCTION public.company_os_is_active_tenant_principal(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.company_os_is_active_tenant_principal(uuid, uuid) TO company_os_runtime;
REVOKE SELECT ON TABLE public.principals FROM company_os_runtime;
COMMENT ON FUNCTION public.company_os_is_active_tenant_principal(uuid, uuid) IS
  'Tenant-context-bound boolean check for active principal and membership; does not expose the global principal registry.';
