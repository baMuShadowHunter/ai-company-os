BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
  IF NOT public.company_os_lock_workspace_import_executor(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004'
  ) THEN
    RAISE EXCEPTION 'active service principal should pass and be locked';
  END IF;

  IF public.company_os_lock_workspace_import_executor(
    '10000000-0000-4000-8000-000000000001',
    '33000000-0000-4000-8000-000000000003'
  ) THEN
    RAISE EXCEPTION 'agent principal must not be accepted as the service executor';
  END IF;

  IF public.company_os_lock_workspace_import_executor(
    '20000000-0000-4000-8000-000000000002',
    '44000000-0000-4000-8000-000000000004'
  ) THEN
    RAISE EXCEPTION 'service principal must not be accepted outside the verified tenant context';
  END IF;
END
$assert$;
COMMIT;

BEGIN;
UPDATE public.principal_memberships
   SET status = 'revoked', revoked_at = CURRENT_TIMESTAMP
 WHERE organization_id = '10000000-0000-4000-8000-000000000001'
   AND principal_id = '44000000-0000-4000-8000-000000000004';
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
  IF public.company_os_lock_workspace_import_executor(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004'
  ) THEN
    RAISE EXCEPTION 'revoked service membership must fail closed';
  END IF;
END
$assert$;
ROLLBACK;

BEGIN;
UPDATE public.service_principals
   SET service_key = 'not-the-workspace-import-executor'
 WHERE principal_id = '44000000-0000-4000-8000-000000000004';
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
  IF public.company_os_lock_workspace_import_executor(
    '10000000-0000-4000-8000-000000000001',
    '44000000-0000-4000-8000-000000000004'
  ) THEN
    RAISE EXCEPTION 'a different service key must not be accepted as the workspace import executor';
  END IF;
END
$assert$;
ROLLBACK;
