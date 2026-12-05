-- Assertions run after the real Supabase migration has been applied to this isolated fixture.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['projects','tasks','task_acceptance_criteria'] LOOP
    IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = format('public.%I', table_name)::regclass) THEN
      RAISE EXCEPTION '% must enable and force row-level security', table_name;
    END IF;
    IF NOT has_table_privilege('company_os_runtime', format('public.%I', table_name), 'SELECT,INSERT,UPDATE,DELETE') THEN
      RAISE EXCEPTION 'company_os_runtime is missing required privileges on %', table_name;
    END IF;
    IF has_table_privilege('anon', format('public.%I', table_name), 'SELECT')
       OR has_table_privilege('authenticated', format('public.%I', table_name), 'SELECT')
       OR has_table_privilege('service_role', format('public.%I', table_name), 'SELECT') THEN
      RAISE EXCEPTION 'API-facing role unexpectedly has direct access to %', table_name;
    END IF;
  END LOOP;
END;
$$;

-- Seed a second-tenant project as the migration-test owner to verify composite tenant FKs.
INSERT INTO public.projects
 (id,organization_id,key,name,owner_principal_id,created_by_principal_id,created_at,updated_at)
VALUES
 ('82000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',
  'org-two-project','Org two project',
  '22000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002',now(),now());

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
INSERT INTO public.projects
 (id,organization_id,key,name,owner_principal_id,created_by_principal_id,created_at,updated_at)
VALUES
 ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
  'org-one-project','Org one project',
  '11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001',now(),now());
INSERT INTO public.tasks
 (id,organization_id,project_id,title,description,created_by_principal_id,accountable_owner_principal_id,created_at,updated_at)
VALUES
 ('91000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001','Tenant-safe task','Proof task',
  '11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001',now(),now());
INSERT INTO public.task_acceptance_criteria
 (organization_id,task_id,criterion_id,position,description)
VALUES
 ('10000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','ac-1',0,'Persisted criterion');
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 1 THEN RAISE EXCEPTION 'org one must see only its project'; END IF;
  IF (SELECT count(*) FROM public.tasks) <> 1 THEN RAISE EXCEPTION 'org one must see its task'; END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 1 THEN RAISE EXCEPTION 'org one must see its criterion'; END IF;
  BEGIN
    INSERT INTO public.tasks
      (id,organization_id,project_id,title,description,created_by_principal_id,created_at,updated_at)
    VALUES
      ('92000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
       '82000000-0000-4000-8000-000000000002','Cross-tenant reference','Must fail',
       '11000000-0000-4000-8000-000000000001',now(),now());
    RAISE EXCEPTION 'cross-tenant project reference unexpectedly succeeded';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 1 THEN RAISE EXCEPTION 'org two must see only its project'; END IF;
  IF (SELECT count(*) FROM public.tasks) <> 0 THEN RAISE EXCEPTION 'org two must not see org one task'; END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 0 THEN RAISE EXCEPTION 'org two must not see org one criteria'; END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 0 THEN RAISE EXCEPTION 'projects visible without tenant context'; END IF;
  IF (SELECT count(*) FROM public.tasks) <> 0 THEN RAISE EXCEPTION 'tasks visible without tenant context'; END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 0 THEN RAISE EXCEPTION 'criteria visible without tenant context'; END IF;
END;
$$;
COMMIT;
