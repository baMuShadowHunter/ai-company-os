-- Assertions for the actual cloud Planner migration, run in an isolated DB.
DO $$
BEGIN
  IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.personal_planner_documents'::regclass) THEN
    RAISE EXCEPTION 'Planner document table must enable and force RLS';
  END IF;
  IF NOT has_table_privilege('company_os_runtime', 'public.personal_planner_documents', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'company_os_runtime is missing Planner document privileges';
  END IF;
  IF has_table_privilege('anon', 'public.personal_planner_documents', 'SELECT')
     OR has_table_privilege('authenticated', 'public.personal_planner_documents', 'SELECT')
     OR has_table_privilege('service_role', 'public.personal_planner_documents', 'SELECT') THEN
    RAISE EXCEPTION 'an API-facing role has direct Planner document access';
  END IF;
  IF (SELECT count(*) FROM public.permission_catalog WHERE permission_key IN ('personal_planner.read','personal_planner.write')) <> 2 THEN
    RAISE EXCEPTION 'Planner permissions were not registered';
  END IF;
  IF (SELECT count(*) FROM public.organization_role_permissions WHERE role_id='a0000000-0000-4000-8000-000000000001' AND permission_key IN ('personal_planner.read','personal_planner.write')) <> 2 THEN
    RAISE EXCEPTION 'Founder Planner permissions were not assigned';
  END IF;
END;
$$;

-- Seed private documents as the migration owner, then exercise owner and tenant RLS.
INSERT INTO public.personal_planner_documents(organization_id, principal_id, items)
VALUES
 ('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','[{"id":"owner-one","kind":"task"}]'::jsonb),
 ('10000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','[{"id":"owner-two","kind":"note"}]'::jsonb),
 ('20000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002','[{"id":"tenant-two","kind":"event"}]'::jsonb);

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
SET LOCAL app.principal_id = '11000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.personal_planner_documents) <> 1 THEN
    RAISE EXCEPTION 'a principal must see only their own Planner document';
  END IF;
  IF (SELECT items->0->>'id' FROM public.personal_planner_documents) <> 'owner-one' THEN
    RAISE EXCEPTION 'owner RLS returned another principal document';
  END IF;
  UPDATE public.personal_planner_documents
     SET items = '[]'::jsonb
   WHERE principal_id = '12000000-0000-4000-8000-000000000002';
  IF FOUND THEN RAISE EXCEPTION 'one principal updated another principal Planner'; END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
SET LOCAL app.principal_id = '22000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.personal_planner_documents) <> 1 THEN
    RAISE EXCEPTION 'one organization must not see another organization Planner';
  END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.personal_planner_documents) <> 0 THEN
    RAISE EXCEPTION 'Planner documents must not be visible without tenant and principal context';
  END IF;
END;
$$;
COMMIT;
