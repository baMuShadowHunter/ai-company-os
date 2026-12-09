SELECT id AS workspace_id FROM company_os.workspaces WHERE singleton_key IS TRUE \gset proof_
SELECT id AS founder_actor_id FROM company_os.actors WHERE actor_kind='founder' AND status='active' \gset proof_
SELECT id AS system_actor_id FROM company_os.actors WHERE actor_kind='system' AND status='active' \gset proof_

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '12000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);
INSERT INTO company_os.approval_requests (workspace_id,id,requester_actor_id)
VALUES (:'proof_workspace_id'::uuid,'a3000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001');
INSERT INTO company_os.approval_payload_snapshots
(workspace_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
VALUES
(:'proof_workspace_id'::uuid,'a3000000-0000-4000-8000-000000000001','test.action','system_command','system:test/wrong-consume',
 'sha256:e8b4e087f5ae06e8a4d182193df0c44b02933755a12503d858cd2cf33ca167dd',NULL,
 '{"actionType":"test.action","target":{"resourceId":"system:test/wrong-consume","resourceType":"system_command"}}');
UPDATE company_os.approval_requests
SET state='requested',version=1,action_type='test.action',target_resource_type='system_command',
 target_resource_id='system:test/wrong-consume',payload_hash='sha256:e8b4e087f5ae06e8a4d182193df0c44b02933755a12503d858cd2cf33ca167dd',
 policy_version='policy-v1',expires_at='2026-12-09T09:00:00Z',updated_at='2026-12-09T07:12:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a3000000-0000-4000-8000-000000000001' AND version=0;
INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a3000000-0000-4000-8000-000000000001','draft','requested',
 '12000000-0000-4000-8000-000000000001','ai_employee',0,1,'AI request','{"commandType":"request"}','2026-12-09T07:12:00Z');
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_founder_actor_id', true);
SELECT set_config('app.actor_kind', 'founder', true);
UPDATE company_os.approval_requests
SET state='approved',version=2,decision_outcome='approved',
 decided_by_actor_id=:'proof_founder_actor_id'::uuid,decided_at='2026-12-09T07:13:00Z',
 decision_reason=NULL,decision_findings='[]'::jsonb,updated_at='2026-12-09T07:13:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a3000000-0000-4000-8000-000000000001' AND version=1;
INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a3000000-0000-4000-8000-000000000001','requested','approved',
 :'proof_founder_actor_id'::uuid,'founder',1,2,'Founder approved','{"commandType":"decide"}','2026-12-09T07:13:00Z');
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_system_actor_id', true);
SELECT set_config('app.actor_kind', 'system', true);
UPDATE company_os.approval_requests
SET state='consumed',version=3,consumed_by_actor_id=:'proof_system_actor_id'::uuid,
 consumed_at='2026-12-09T07:14:00Z',updated_at='2026-12-09T07:14:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a3000000-0000-4000-8000-000000000001' AND version=2;
INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a3000000-0000-4000-8000-000000000001','approved','consumed',
 :'proof_system_actor_id'::uuid,'system',2,3,'Wrong provider payload',
 '{"commandType":"consume","actionType":"test.action","target":{"resourceId":"another-target","resourceType":"system_command"},"payloadHash":"sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}',
 '2026-12-09T07:14:00Z');
COMMIT;
