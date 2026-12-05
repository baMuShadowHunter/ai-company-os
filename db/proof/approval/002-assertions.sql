-- Assertions run after applying the real approval migration in an isolated PostgreSQL database.
DO $assertfirst$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['approval_requests','approval_payload_snapshots','approval_events'] LOOP
    IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = format('public.%I',table_name)::regclass) THEN
      RAISE EXCEPTION '% must enable and force RLS',table_name;
    END IF;
    IF has_table_privilege('anon',format('public.%I',table_name),'SELECT')
       OR has_table_privilege('authenticated',format('public.%I',table_name),'SELECT')
       OR has_table_privilege('service_role',format('public.%I',table_name),'SELECT') THEN
      RAISE EXCEPTION 'API role unexpectedly has direct access to %',table_name;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('company_os_runtime','public.approval_requests','SELECT,INSERT,UPDATE')
    OR has_table_privilege('company_os_runtime','public.approval_requests','DELETE') THEN
    RAISE EXCEPTION 'approval request runtime privileges are incorrect';
  END IF;
  IF NOT has_table_privilege('company_os_runtime','public.approval_payload_snapshots','SELECT,INSERT')
    OR has_table_privilege('company_os_runtime','public.approval_payload_snapshots','UPDATE,DELETE') THEN
    RAISE EXCEPTION 'approval snapshot must be append-only';
  END IF;
  IF NOT has_table_privilege('company_os_runtime','public.approval_events','SELECT,INSERT')
    OR has_table_privilege('company_os_runtime','public.approval_events','UPDATE,DELETE') THEN
    RAISE EXCEPTION 'approval events must be append-only';
  END IF;
END $assertfirst$;

DO $assert$
BEGIN
  IF (SELECT count(*) FROM public.organization_role_permissions rp
      JOIN public.organization_roles r ON r.organization_id=rp.organization_id AND r.id=rp.role_id
      WHERE r.role_key='founder-ceo'
        AND rp.permission_key IN ('approval.read','approval.request','approval.decide','approval.revoke')) <> 4 THEN
    RAISE EXCEPTION 'Founder & CEO must receive only the intended human approval permissions';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.organization_role_permissions rp
    JOIN public.organization_roles r ON r.organization_id=rp.organization_id AND r.id=rp.role_id
    WHERE r.role_key='specialist'
      AND rp.permission_key LIKE 'approval.%'
  ) THEN
    RAISE EXCEPTION 'Specialist role must not receive approval permissions';
  END IF;
  IF (
    SELECT count(*) FROM public.organization_role_permissions rp
    JOIN public.organization_roles r ON r.organization_id=rp.organization_id AND r.id=rp.role_id
    WHERE r.role_key IN ('department-manager','hr-talent-manager')
      AND rp.permission_key='approval.request'
  ) <> 2 THEN
    RAISE EXCEPTION 'Manager roles must be able to submit actions for human review';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.organization_role_permissions rp
    JOIN public.organization_roles r ON r.organization_id=rp.organization_id AND r.id=rp.role_id
    WHERE r.role_key IN ('department-manager','hr-talent-manager')
      AND rp.permission_key IN ('approval.decide','approval.revoke','approval.consume','approval.expire')
  ) THEN
    RAISE EXCEPTION 'Manager roles must not receive approval decision or broker permissions';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.organization_role_permissions rp
    JOIN public.organization_roles r ON r.organization_id=rp.organization_id AND r.id=rp.role_id
    WHERE r.role_key='founder-ceo'
      AND rp.permission_key IN ('approval.consume','approval.expire')
  ) THEN
    RAISE EXCEPTION 'Human founder role must not receive broker/expiry service permissions';
  END IF;
END $assert$;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
INSERT INTO public.approval_requests(id,organization_id,requester_principal_id,state,version)
VALUES ('a1000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','draft',0);
INSERT INTO public.approval_payload_snapshots(organization_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
VALUES ('10000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','company.workspace_import.commit','company_workspace_import','workspace-a','sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','{"preview":"immutable"}');
UPDATE public.approval_requests SET
 state='requested',version=1,action_type='company.workspace_import.commit',
 target_resource_type='company_workspace_import',target_resource_id='workspace-a',
 payload_hash='sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
 policy_version='policy-v1',expires_at=now()+interval '1 hour',updated_at=now()
WHERE organization_id='10000000-0000-4000-8000-000000000001' AND id='a1000000-0000-4000-8000-000000000001';
INSERT INTO public.approval_events(organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,previous_version,new_version,reason)
VALUES ('10000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','draft','requested','11000000-0000-4000-8000-000000000001','human',0,1,'Requested for CEO review');
DO $$
BEGIN
  IF (SELECT count(*) FROM public.approval_requests) <> 1
     OR (SELECT count(*) FROM public.approval_payload_snapshots) <> 1
     OR (SELECT count(*) FROM public.approval_events) <> 1 THEN
    RAISE EXCEPTION 'tenant one must see its approval data';
  END IF;
  BEGIN
    UPDATE public.approval_requests SET payload_hash='sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',version=2
    WHERE id='a1000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'approval payload mutation unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'approval payload mutation unexpectedly succeeded' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.approval_requests SET state='approved',version=9
    WHERE id='a1000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'approval version jump unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'approval version jump unexpectedly succeeded' THEN RAISE; END IF;
  END;
END $$;
UPDATE public.approval_requests SET
 state='approved',version=2,decision_outcome='approved',
 decided_by_principal_id='12000000-0000-4000-8000-000000000001',
 decided_at=now(),decision_reason=NULL,decision_findings='[]'::jsonb,updated_at=now()
WHERE id='a1000000-0000-4000-8000-000000000001';
INSERT INTO public.approval_events(organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,previous_version,new_version,reason)
VALUES ('10000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','requested','approved','12000000-0000-4000-8000-000000000001','human',1,2,'Independent approval');
UPDATE public.approval_requests SET
 state='expired',version=3,expired_at=now(),updated_at=now()
WHERE id='a1000000-0000-4000-8000-000000000001';
INSERT INTO public.approval_events(organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,previous_version,new_version,reason)
VALUES ('10000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','approved','expired',NULL,'system',2,3,'Approval expiry reached');
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.approval_requests) <> 0
     OR (SELECT count(*) FROM public.approval_payload_snapshots) <> 0
     OR (SELECT count(*) FROM public.approval_events) <> 0 THEN
    RAISE EXCEPTION 'tenant two must not see tenant one approvals';
  END IF;
END $$;
COMMIT;

-- Verify composite tenant FKs independently of RLS, using the isolated proof owner.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.approval_requests(id,organization_id,requester_principal_id)
    VALUES ('a2000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'cross-tenant approval requester unexpectedly succeeded';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;

-- The proof owner bypasses RLS here so immutable triggers are tested independently
-- from the runtime role's already-verified lack of UPDATE/DELETE grants.
DO $$
BEGIN
  BEGIN
    UPDATE public.approval_payload_snapshots SET payload_snapshot='{}';
    RAISE EXCEPTION 'approval snapshot mutation unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'approval snapshot mutation unexpectedly succeeded' THEN RAISE; END IF;
  END;
  BEGIN
    DELETE FROM public.approval_events;
    RAISE EXCEPTION 'approval event deletion unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'approval event deletion unexpectedly succeeded' THEN RAISE; END IF;
  END;
END $$;
