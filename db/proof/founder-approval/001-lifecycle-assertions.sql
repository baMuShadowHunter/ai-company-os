-- This proof runs after the Founder workspace and document migrations.
-- The dedicated AI actor is created by the schema owner, not the API runtime.

SELECT id AS workspace_id FROM company_os.workspaces WHERE singleton_key IS TRUE \gset proof_
SELECT id AS founder_actor_id FROM company_os.actors WHERE actor_kind='founder' AND status='active' \gset proof_
SELECT id AS system_actor_id FROM company_os.actors WHERE actor_kind='system' AND status='active' \gset proof_

GRANT company_os_schema_owner TO postgres;
SET ROLE company_os_schema_owner;
INSERT INTO company_os.actors (id, workspace_id, actor_kind, display_name, status)
VALUES ('12000000-0000-4000-8000-000000000001', :'proof_workspace_id'::uuid, 'ai_employee', 'Approval proof AI', 'active')
ON CONFLICT (workspace_id, id) DO NOTHING;
RESET ROLE;
REVOKE company_os_schema_owner FROM postgres;

-- AI employee submits the immutable action request.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '12000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);

INSERT INTO company_os.approval_requests (workspace_id,id,requester_actor_id)
VALUES (:'proof_workspace_id'::uuid,'a1000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001');

INSERT INTO company_os.approval_payload_snapshots
(workspace_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
VALUES
(:'proof_workspace_id'::uuid,'a1000000-0000-4000-8000-000000000001','test.action','system_command','system:test/approval',
 'sha256:eb51a7afbb778862452b3b116652dc706ba3a9436d275792106b5593cec50bb7',NULL,
 '{"actionType":"test.action","target":{"resourceId":"system:test/approval","resourceType":"system_command"}}');

UPDATE company_os.approval_requests
SET state='requested', version=1, action_type='test.action',
    target_resource_type='system_command', target_resource_id='system:test/approval',
    payload_hash='sha256:eb51a7afbb778862452b3b116652dc706ba3a9436d275792106b5593cec50bb7',
    policy_version='policy-v1', expires_at='2026-12-09T09:00:00Z',
    updated_at='2026-12-09T07:01:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a1000000-0000-4000-8000-000000000001' AND version=0;

INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a1000000-0000-4000-8000-000000000001','draft','requested',
 '12000000-0000-4000-8000-000000000001','ai_employee',0,1,'AI requested Founder approval',
 '{"commandType":"request"}','2026-12-09T07:01:00Z');
COMMIT;

-- Founder human decides the request. The requester is a different AI actor.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_founder_actor_id', true);
SELECT set_config('app.actor_kind', 'founder', true);

UPDATE company_os.approval_requests
SET state='approved', version=2, decision_outcome='approved',
    decided_by_actor_id=:'proof_founder_actor_id'::uuid,
    decided_at='2026-12-09T07:02:00Z', decision_reason=NULL,
    decision_findings='[]'::jsonb, updated_at='2026-12-09T07:02:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a1000000-0000-4000-8000-000000000001' AND version=1;

INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a1000000-0000-4000-8000-000000000001','requested','approved',
 :'proof_founder_actor_id'::uuid,'founder',1,2,'Founder approved the immutable action',
 '{"commandType":"decide","outcome":"approved"}','2026-12-09T07:02:00Z');
COMMIT;

-- System broker consumes only the exact approved action/target/digest.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_system_actor_id', true);
SELECT set_config('app.actor_kind', 'system', true);

UPDATE company_os.approval_requests
SET state='consumed', version=3, consumed_by_actor_id=:'proof_system_actor_id'::uuid,
    consumed_at='2026-12-09T07:03:00Z', updated_at='2026-12-09T07:03:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a1000000-0000-4000-8000-000000000001' AND version=2;

INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a1000000-0000-4000-8000-000000000001','approved','consumed',
 :'proof_system_actor_id'::uuid,'system',2,3,'Provider confirmed exact action',
 '{"commandType":"consume","actionType":"test.action","target":{"resourceId":"system:test/approval","resourceType":"system_command"},"payloadHash":"sha256:eb51a7afbb778862452b3b116652dc706ba3a9436d275792106b5593cec50bb7"}',
 '2026-12-09T07:03:00Z');
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_system_actor_id', true);
SELECT set_config('app.actor_kind', 'system', true);
DO $assertions$
DECLARE state_value text;
DECLARE version_value integer;
DECLARE event_count integer;
DECLARE snapshot_count integer;
BEGIN
  SELECT state,version INTO state_value,version_value
    FROM company_os.approval_requests WHERE id='a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO event_count FROM company_os.approval_events WHERE approval_request_id='a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO snapshot_count FROM company_os.approval_payload_snapshots WHERE approval_request_id='a1000000-0000-4000-8000-000000000001';
  IF state_value <> 'consumed' OR version_value <> 3 OR event_count <> 3 OR snapshot_count <> 1 THEN
    RAISE EXCEPTION 'Founder approval lifecycle proof failed: state %, version %, events %, snapshots %',
      state_value,version_value,event_count,snapshot_count;
  END IF;
END;
$assertions$;
COMMIT;

SELECT 'Founder actor approval request/decision/consume proof passed' AS result;
