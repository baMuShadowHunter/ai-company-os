-- Tenant-scoped read access and a SECURITY DEFINER row-lock boundary for
-- canonical membership rows. Runtime callers do not receive UPDATE privilege
-- merely to use SELECT ... FOR SHARE.
DO $prerequisite$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before tenant membership access is configured';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='principal_memberships' AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'principal_memberships must have RLS enabled before runtime access is configured';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='principal_memberships'
      AND policyname='company_os_runtime_tenant_scope'
      AND roles @> ARRAY['company_os_runtime']::name[]
  ) THEN
    RAISE EXCEPTION 'tenant-scoped runtime membership policy is required';
  END IF;
END
$prerequisite$;

GRANT SELECT ON TABLE public.principal_memberships TO company_os_runtime;
REVOKE UPDATE, DELETE ON TABLE public.principal_memberships FROM company_os_runtime;

CREATE OR REPLACE FUNCTION public.company_os_lock_active_tenant_memberships(
  p_organization_id uuid,
  p_principal_ids uuid[]
)
RETURNS uuid[]
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path=pg_catalog,public
AS $function$
DECLARE
  v_expected_count integer;
  v_locked_ids uuid[];
BEGIN
  IF nullif(current_setting('app.organization_id',true),'')::uuid IS DISTINCT FROM p_organization_id
     OR p_principal_ids IS NULL THEN
    RETURN ARRAY[]::uuid[];
  END IF;

  SELECT count(DISTINCT principal_id)::integer INTO v_expected_count
  FROM unnest(p_principal_ids) AS ids(principal_id);
  IF v_expected_count<>cardinality(p_principal_ids) THEN RETURN ARRAY[]::uuid[]; END IF;
  IF v_expected_count=0 THEN RETURN ARRAY[]::uuid[]; END IF;

  SELECT COALESCE(array_agg(locked.principal_id ORDER BY locked.principal_id),ARRAY[]::uuid[])
    INTO v_locked_ids
  FROM (
    SELECT membership.principal_id
    FROM public.principal_memberships AS membership
    WHERE membership.organization_id=p_organization_id
      AND membership.principal_id=ANY(p_principal_ids)
      AND membership.status='active'
      AND membership.valid_from<=CURRENT_TIMESTAMP
      AND (membership.valid_until IS NULL OR membership.valid_until>CURRENT_TIMESTAMP)
    ORDER BY membership.principal_id
    FOR SHARE
  ) AS locked;

  IF cardinality(v_locked_ids)<>v_expected_count THEN RETURN ARRAY[]::uuid[]; END IF;
  RETURN v_locked_ids;
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_lock_active_tenant_memberships(uuid,uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_lock_active_tenant_memberships(uuid,uuid[]) TO company_os_runtime;

COMMENT ON TABLE public.principal_memberships IS
  'Canonical tenant membership registry. Runtime reads are constrained by company_os_runtime_tenant_scope RLS; this migration grants no membership UPDATE or DELETE rights and leaves the existing identity-provisioning INSERT boundary unchanged.';
COMMENT ON FUNCTION public.company_os_lock_active_tenant_memberships(uuid,uuid[]) IS
  'Checks and share-locks active memberships only within the verified organization; returns matched IDs without granting SELECT FOR SHARE privileges on the canonical membership table.';
