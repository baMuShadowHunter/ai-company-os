-- The workspace import executor uses a dedicated service identity, not any
-- arbitrary service principal. The registry remains inaccessible to tenant runtime.
CREATE TABLE IF NOT EXISTS public.service_principals (
  principal_id uuid PRIMARY KEY
    REFERENCES public.principals(id) ON DELETE RESTRICT,
  service_key text NOT NULL UNIQUE
    CHECK (char_length(btrim(service_key)) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_principals FORCE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.service_principals FROM PUBLIC, company_os_runtime;
DO $revoke_roles$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.service_principals FROM %I', role_name);
    END IF;
  END LOOP;
END
$revoke_roles$;

DROP FUNCTION IF EXISTS public.company_os_lock_active_service_principal(uuid, uuid);

CREATE OR REPLACE FUNCTION public.company_os_lock_workspace_import_executor(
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
  v_service_key text;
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

  IF NOT FOUND OR v_principal_type <> 'service' OR v_principal_status <> 'active' THEN
    RETURN false;
  END IF;

  SELECT service.service_key
    INTO v_service_key
  FROM public.service_principals AS service
  WHERE service.principal_id = p_principal_id
  FOR SHARE;

  RETURN FOUND AND v_service_key = 'workspace-import-executor';
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_lock_workspace_import_executor(uuid, uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_lock_workspace_import_executor(uuid, uuid)
  TO company_os_runtime;

COMMENT ON FUNCTION public.company_os_lock_workspace_import_executor(uuid, uuid) IS
  'Verifies and share-locks the dedicated workspace-import-executor service identity, tenant membership and principal status; requires transaction-local verified organization context.';

DO $prerequisite$
BEGIN
  IF to_regclass('public.resource_grants') IS NULL THEN
    RAISE EXCEPTION 'resource_grants must exist before workspace import approval-grant locking is installed';
  END IF;
END
$prerequisite$;

CREATE OR REPLACE FUNCTION public.company_os_lock_workspace_import_approval_grant(
  p_organization_id uuid,
  p_service_principal_id uuid,
  p_approval_request_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_grant_id uuid;
BEGIN
  IF nullif(current_setting('app.organization_id', true), '')::uuid
       IS DISTINCT FROM p_organization_id THEN
    RETURN false;
  END IF;

  SELECT resource_grant.id
    INTO v_grant_id
  FROM public.resource_grants AS resource_grant
  WHERE resource_grant.organization_id = p_organization_id
    AND resource_grant.principal_id = p_service_principal_id
    AND resource_grant.permission_key = 'approval.consume'
    AND resource_grant.resource_type = 'approval_request'
    AND resource_grant.resource_id = p_approval_request_id
    AND resource_grant.status = 'active'
    AND resource_grant.revoked_at IS NULL
    AND resource_grant.valid_from <= CURRENT_TIMESTAMP
    AND (resource_grant.valid_until IS NULL OR resource_grant.valid_until > CURRENT_TIMESTAMP)
  FOR SHARE;

  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_lock_workspace_import_approval_grant(uuid, uuid, uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_lock_workspace_import_approval_grant(uuid, uuid, uuid)
  TO company_os_runtime;

COMMENT ON FUNCTION public.company_os_lock_workspace_import_approval_grant(uuid, uuid, uuid) IS
  'Verifies and share-locks only the active approval.consume grant for the exact workspace import approval request in the verified tenant.';
