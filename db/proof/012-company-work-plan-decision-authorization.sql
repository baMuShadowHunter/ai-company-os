-- Verify the server-side CEO decision authorization boundary in the disposable proof DB.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
 IF public.company_os_lock_active_tenant_principals(
   '10000000-0000-4000-8000-000000000001',ARRAY['22000000-0000-4000-8000-000000000002']::uuid[]
 ) THEN RAISE EXCEPTION 'the org-two fixture principal must not be granted membership in org one'; END IF;
 IF NOT public.company_os_authorize_company_work_plan_decision(
   '10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'active human executive with explicit decision permission must be authorized'; END IF;
 IF public.company_os_authorize_company_work_plan_decision(
   '10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
 ) THEN RAISE EXCEPTION 'a human proposer without CEO decision permission must be denied'; END IF;
 IF public.company_os_authorize_company_work_plan_decision(
   '20000000-0000-4000-8000-000000000002','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'decision authorization must reject a different tenant context'; END IF;
 IF NOT public.company_os_authorize_company_work_plan_task_creation(
   '10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'active human executive with task creation permission must be authorized'; END IF;
 IF public.company_os_authorize_company_work_plan_task_creation(
   '10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
 ) THEN RAISE EXCEPTION 'a human proposer without CEO task creation permission must be denied'; END IF;
 IF public.company_os_authorize_company_work_plan_task_creation(
   '20000000-0000-4000-8000-000000000002','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'task creation authorization must reject a different tenant context'; END IF;
END;
$assert$;
COMMIT;

BEGIN;
UPDATE public.principal_memberships
SET status='revoked',revoked_at=CURRENT_TIMESTAMP
WHERE organization_id='10000000-0000-4000-8000-000000000001'
  AND principal_id='88000000-0000-4000-8000-000000000008';
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $assert$
BEGIN
 IF public.company_os_authorize_company_work_plan_decision(
   '10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'revoked membership must fail CEO decision authorization'; END IF;
 IF public.company_os_authorize_company_work_plan_task_creation(
   '10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008'
 ) THEN RAISE EXCEPTION 'revoked membership must fail CEO task creation authorization'; END IF;
END;
$assert$;
ROLLBACK;
