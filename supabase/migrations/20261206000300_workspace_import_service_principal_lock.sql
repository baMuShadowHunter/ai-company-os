-- Transaction-time service-principal validation for the workspace import executor.
-- The helper locks membership first, then principal status; locks persist until
-- the caller's transaction commits or rolls back.
CREATE OR REPLACE FUNCTION public.company_os_lock_active_service_principal(
  p_organization_id uuid,
  p_principal_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_principal_type text;
  v_principal_status text;
BEGIN
  IF nullif(current_setting('app.organization_id', true), '')::uuid
       IS DISTINCT FROM p_organization_id THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.principal_memberships AS membership
  WHERE membership.organization_id = p_organization_id
    AND membership.principal_id = p_principal_id
    AND membership.status = 'active'
    AND membership.valid_from <= CURRENT_TIMESTAMP
    AND (membership.valid_until IS NULL OR membership.valid_until > CURRENT_TIMESTAMP)
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  SELECT principal.principal_type, principal.status
    INTO v_principal_type, v_principal_status
  FROM public.principals AS principal
  WHERE principal.id = p_principal_id
  FOR SHARE;

  RETURN FOUND AND v_principal_type = 'service' AND v_principal_status = 'active';
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_lock_active_service_principal(uuid, uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_lock_active_service_principal(uuid, uuid)
  TO company_os_runtime;

COMMENT ON FUNCTION public.company_os_lock_active_service_principal(uuid, uuid) IS
  'Checks and share-locks an active service principal and its tenant membership in membership-then-principal order; requires transaction-local verified organization context.';
