-- Assertions for the durable source identity and idempotency ledger migration.
DO $assertfirst$
BEGIN
  IF NOT (SELECT relrowsecurity AND relforcerowsecurity
          FROM pg_class WHERE oid='public.workspace_import_ledger'::regclass) THEN
    RAISE EXCEPTION 'workspace import ledger must enable and force RLS';
  END IF;
  IF NOT has_table_privilege('company_os_runtime','public.workspace_import_ledger','SELECT,INSERT')
     OR has_table_privilege('company_os_runtime','public.workspace_import_ledger','UPDATE,DELETE') THEN
    RAISE EXCEPTION 'workspace import ledger runtime grants must be read/insert only';
  END IF;
  IF has_table_privilege('anon','public.workspace_import_ledger','SELECT')
     OR has_table_privilege('authenticated','public.workspace_import_ledger','SELECT')
     OR has_table_privilege('service_role','public.workspace_import_ledger','SELECT') THEN
    RAISE EXCEPTION 'API roles must not access the import ledger directly';
  END IF;
END;
$assertfirst$;

-- Seed a real tenant project and a ledger record bound to the approval proof row.
INSERT INTO public.projects
  (id,organization_id,key,name,owner_principal_id,created_by_principal_id,status,version,created_at,updated_at)
VALUES
  ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   'imported-project','Imported project','11000000-0000-4000-8000-000000000001',
   '11000000-0000-4000-8000-000000000001','active',0,now(),now());

INSERT INTO public.workspace_import_ledger
  (id,organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
   source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
   outcome,target_project_id,expected_target_version,committed_target_version,
   committed_by_principal_id,mapping_decision)
VALUES
  ('b1000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   'workspace-a','project','local-project-1','org1-import-key',
   'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
   'mapping-v1','sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
   'a1000000-0000-4000-8000-000000000001',
   'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
   'created','81000000-0000-4000-8000-000000000001',NULL,0,
   '11000000-0000-4000-8000-000000000001','{"action":"create","reviewed":true}'::jsonb);

-- Same source identity with a different request key is still a duplicate.
DO $assertidentity$
BEGIN
  BEGIN
    INSERT INTO public.workspace_import_ledger
      (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
       source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
       outcome,target_project_id,committed_target_version,committed_by_principal_id,mapping_decision)
    VALUES
      ('10000000-0000-4000-8000-000000000001','workspace-a','project','local-project-1','another-key',
       'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc','mapping-v1',
       'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
       'a1000000-0000-4000-8000-000000000001','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
       'created','81000000-0000-4000-8000-000000000001',0,
       '11000000-0000-4000-8000-000000000001','{"action":"create"}'::jsonb);
    RAISE EXCEPTION 'duplicate source identity unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END;
$assertidentity$;

-- A reused request key with a different source identity is also a duplicate.
DO $assertkey$
BEGIN
  BEGIN
    INSERT INTO public.workspace_import_ledger
      (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
       source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
       outcome,target_project_id,committed_target_version,committed_by_principal_id,mapping_decision)
    VALUES
      ('10000000-0000-4000-8000-000000000001','workspace-other','project','local-project-2','org1-import-key',
       'sha256:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd','mapping-v1',
       'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
       'a1000000-0000-4000-8000-000000000001','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
       'created','81000000-0000-4000-8000-000000000001',0,
       '11000000-0000-4000-8000-000000000001','{"action":"create"}'::jsonb);
    RAISE EXCEPTION 'duplicate organization idempotency key unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END;
$assertkey$;

-- Target-kind and outcome constraints prevent a project source from pointing at a task.
DO $assertkind$
BEGIN
  BEGIN
    INSERT INTO public.workspace_import_ledger
      (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
       source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
       outcome,target_task_id,committed_target_version,committed_by_principal_id,mapping_decision)
    VALUES
      ('10000000-0000-4000-8000-000000000001','workspace-a','project','bad-kind','bad-kind-key',
       'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc','mapping-v1',
       'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
       'a1000000-0000-4000-8000-000000000001','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
       'created','91000000-0000-4000-8000-000000000001',0,
       '11000000-0000-4000-8000-000000000001','{"action":"create"}'::jsonb);
    RAISE EXCEPTION 'source/target kind mismatch unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$assertkind$;

-- Cross-tenant target references must fail even when the caller knows a foreign UUID.
INSERT INTO public.approval_requests(id,organization_id,requester_principal_id,state,version)
VALUES ('a2000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',
        '22000000-0000-4000-8000-000000000002','draft',0);
DO $asserttenant$
BEGIN
  BEGIN
    INSERT INTO public.workspace_import_ledger
      (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
       source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
       outcome,target_project_id,committed_target_version,committed_by_principal_id,mapping_decision)
    VALUES
      ('20000000-0000-4000-8000-000000000002','workspace-b','project','foreign-target','org2-foreign-target',
       'sha256:eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee','mapping-v1',
       'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
       'a2000000-0000-4000-8000-000000000002','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
       'created','81000000-0000-4000-8000-000000000001',0,
       '22000000-0000-4000-8000-000000000002','{"action":"create"}'::jsonb);
    RAISE EXCEPTION 'cross-tenant target reference unexpectedly succeeded';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$asserttenant$;

-- The same idempotency key may be reused in a different organization namespace.
INSERT INTO public.workspace_import_ledger
  (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
   source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
   outcome,committed_by_principal_id,mapping_decision)
VALUES
  ('20000000-0000-4000-8000-000000000002','workspace-b','task','local-task-1','org1-import-key',
   'sha256:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff','mapping-v1',
   'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
   'a2000000-0000-4000-8000-000000000002','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
   'skipped','22000000-0000-4000-8000-000000000002','{"action":"skip"}'::jsonb);

-- Runtime reads are organization-scoped.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $assertreadone$
BEGIN
  IF (SELECT count(*) FROM public.workspace_import_ledger) <> 1 THEN
    RAISE EXCEPTION 'tenant one must see only its ledger row';
  END IF;
END;
$assertreadone$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
DO $assertreadtwo$
BEGIN
  IF (SELECT count(*) FROM public.workspace_import_ledger) <> 1 THEN
    RAISE EXCEPTION 'tenant two must see only its ledger row';
  END IF;
END;
$assertreadtwo$;
COMMIT;

-- Ledger rows are immutable, independently of runtime role grants.
DO $assertimmutable$
BEGIN
  BEGIN
    UPDATE public.workspace_import_ledger SET mapping_decision='{"action":"overwrite"}'::jsonb;
    RAISE EXCEPTION 'ledger update unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'ledger update unexpectedly succeeded' THEN RAISE; END IF;
  END;
  BEGIN
    DELETE FROM public.workspace_import_ledger;
    RAISE EXCEPTION 'ledger delete unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'ledger delete unexpectedly succeeded' THEN RAISE; END IF;
  END;
END;
$assertimmutable$;
