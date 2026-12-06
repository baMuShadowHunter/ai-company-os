-- Verify that a human can invoke the import command without receiving
-- the service-only permission that consumes the approved action.
DO $assert$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.permission_catalog
    WHERE permission_key = 'workspace_import.execute' AND risk_level = 'critical'
  ) THEN
    RAISE EXCEPTION 'workspace_import.execute must be catalogued as critical';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organization_roles r
    JOIN public.organization_role_permissions rp
      ON rp.organization_id = r.organization_id AND rp.role_id = r.id
    WHERE r.role_key = 'founder-ceo'
      AND r.organization_id = '10000000-0000-4000-8000-000000000001'
      AND rp.permission_key = 'workspace_import.execute'
  ) THEN
    RAISE EXCEPTION 'Founder role must receive workspace_import.execute';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.organization_roles r
    JOIN public.organization_role_permissions rp
      ON rp.organization_id = r.organization_id AND rp.role_id = r.id
    WHERE rp.permission_key = 'workspace_import.execute'
      AND r.role_key <> 'founder-ceo'
  ) THEN
    RAISE EXCEPTION 'workspace_import.execute must not be granted to non-Founder roles';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.organization_role_permissions
    WHERE permission_key = 'approval.consume'
  ) THEN
    RAISE EXCEPTION 'approval.consume must not be granted through a human/agent role';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.permission_catalog
    WHERE permission_key = 'approval.consume' AND risk_level = 'critical'
  ) THEN
    RAISE EXCEPTION 'approval.consume must remain a catalogued critical permission';
  END IF;
END
$assert$;
