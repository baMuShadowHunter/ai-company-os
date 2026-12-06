BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$ BEGIN
 IF NOT public.company_os_is_active_tenant_principal('10000000-0000-4000-8000-000000000001','44000000-0000-4000-8000-000000000004') THEN RAISE EXCEPTION 'active service principal should be visible within its tenant'; END IF;
 IF public.company_os_is_active_tenant_principal('20000000-0000-4000-8000-000000000002','44000000-0000-4000-8000-000000000004') THEN RAISE EXCEPTION 'principal helper must reject a different tenant context'; END IF;
 IF public.company_os_is_active_tenant_principal('10000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'principal helper must reject a principal without membership in this tenant'; END IF;
 BEGIN PERFORM 1 FROM public.principals; RAISE EXCEPTION 'generic tenant runtime unexpectedly read the global principal registry'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $assert$;
COMMIT;

BEGIN;
UPDATE public.principal_memberships SET status='revoked',revoked_at=CURRENT_TIMESTAMP WHERE organization_id='10000000-0000-4000-8000-000000000001' AND principal_id='44000000-0000-4000-8000-000000000004';
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assert$ BEGIN IF public.company_os_is_active_tenant_principal('10000000-0000-4000-8000-000000000001','44000000-0000-4000-8000-000000000004') THEN RAISE EXCEPTION 'revoked membership must fail closed'; END IF; END $assert$;
ROLLBACK;
