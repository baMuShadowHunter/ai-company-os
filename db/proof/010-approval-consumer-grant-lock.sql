BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
  IF NOT public.company_os_lock_workspace_import_approval_grant(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004',
    '51000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'exact active approval.consume grant should pass and be locked';
  END IF;

  IF public.company_os_lock_workspace_import_approval_grant(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004',
    '52000000-0000-4000-8000-000000000002'
  ) THEN
    RAISE EXCEPTION 'approval.consume grant must not authorize a different approval request';
  END IF;

  IF public.company_os_lock_workspace_import_approval_grant(
    '10000000-0000-4000-8000-000000000001',
    '33000000-0000-4000-8000-000000000003',
    '51000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'agent principal must not inherit the service approval.consume grant';
  END IF;

  IF public.company_os_lock_workspace_import_approval_grant(
    '20000000-0000-4000-8000-000000000002',
    '44000000-0000-4000-8000-000000000004',
    '51000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'approval grant must not cross the verified tenant boundary';
  END IF;
END
$assert$;
COMMIT;

BEGIN;
UPDATE public.resource_grants
   SET status = 'revoked', revoked_at = CURRENT_TIMESTAMP
 WHERE organization_id = '10000000-0000-4000-8000-000000000001'
   AND principal_id = '44000000-0000-4000-8000-000000000004'
   AND permission_key = 'approval.consume'
   AND resource_type = 'approval_request'
   AND resource_id = '51000000-0000-4000-8000-000000000001';
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
  IF public.company_os_lock_workspace_import_approval_grant(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004',
    '51000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'revoked approval.consume grant must fail closed';
  END IF;
END
$assert$;
ROLLBACK;
