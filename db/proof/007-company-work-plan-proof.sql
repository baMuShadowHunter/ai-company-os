BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.company_work_plans)<>0 THEN RAISE EXCEPTION 'no plan proposals should exist before integration tests'; END IF;
END $$;
COMMIT;
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='20000000-0000-4000-8000-000000000002';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.company_work_plans)<>0 THEN RAISE EXCEPTION 'org two must not see org one plan proposals'; END IF;
END $$;
COMMIT;
