-- Narrow SECURITY DEFINER boundary for locking CEO approval authority rows.
-- The tenant runtime role has SELECT-only access to RBAC tables; SELECT FOR SHARE
-- requires row-lock privileges. Keep those privileges inside this constrained helper.
CREATE OR REPLACE FUNCTION public.company_os_authorize_task_readiness_decision(
  p_organization_id uuid,
  p_actor_principal_id uuid
) RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path=pg_catalog,public
AS $function$
DECLARE
  v_assignment_id uuid;
BEGIN
  IF nullif(current_setting('app.organization_id',true),'')::uuid IS DISTINCT FROM p_organization_id
     OR p_actor_principal_id IS NULL THEN
    RETURN false;
  END IF;

  -- Revalidate and lock active membership/principal state using the established
  -- SECURITY DEFINER helper; it deliberately exposes no global registry reads.
  IF NOT public.company_os_lock_active_tenant_principals(
    p_organization_id, ARRAY[p_actor_principal_id]
  ) THEN
    RETURN false;
  END IF;

  -- The explicit permission is the authority. Executive level and human principal
  -- are additional requirements. Locks prevent concurrent role/permission revocation
  -- between authorization and the atomic approval/task state transition.
  SELECT a.id INTO v_assignment_id
  FROM public.principal_role_assignments a
  JOIN public.principals p
    ON p.id=a.principal_id AND p.kind='human' AND p.status='active'
  JOIN public.organization_roles r
    ON r.organization_id=a.organization_id AND r.id=a.role_id
  JOIN public.organization_role_permissions rp
    ON rp.organization_id=r.organization_id AND rp.role_id=r.id
  WHERE a.organization_id=p_organization_id
    AND a.principal_id=p_actor_principal_id
    AND a.status='active' AND a.revoked_at IS NULL
    AND a.valid_from<=CURRENT_TIMESTAMP
    AND (a.valid_until IS NULL OR a.valid_until>CURRENT_TIMESTAMP)
    AND r.status='active' AND r.role_level='executive'
    AND rp.permission_key='approval.decide'
  ORDER BY a.id
  LIMIT 1
  FOR SHARE OF a,r,rp;

  RETURN v_assignment_id IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_authorize_task_readiness_decision(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_authorize_task_readiness_decision(uuid,uuid) TO company_os_runtime;

COMMENT ON FUNCTION public.company_os_authorize_task_readiness_decision(uuid,uuid) IS
'Checks active tenant membership and an active human executive assignment with approval.decide permission while locking authorization rows. Exposes only a boolean result to the tenant runtime role.';
