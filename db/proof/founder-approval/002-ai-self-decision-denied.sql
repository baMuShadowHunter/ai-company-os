SELECT id AS workspace_id FROM company_os.workspaces WHERE singleton_key IS TRUE \gset proof_
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '12000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);
INSERT INTO company_os.approval_requests (workspace_id,id,requester_actor_id)
VALUES (:'proof_workspace_id'::uuid,'a2000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001');
INSERT INTO company_os.approval_payload_snapshots
(workspace_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
VALUES
(:'proof_workspace_id'::uuid,'a2000000-0000-4000-8000-000000000001','test.action','system_command','system:test/approval',
 'sha256:eb51a7afbb778862452b3b116652dc706ba3a9436d275792106b5593cec50bb7',NULL,
 '{"actionType":"test.action","target":{"resourceId":"system:test/approval","resourceType":"system_command"}}');
UPDATE company_os.approval_requests
SET state='requested',version=1,action_type='test.action',target_resource_type='system_command',
 target_resource_id='system:test/approval',payload_hash='sha256:eb51a7afbb778862452b3b116652dc706ba3a9436d275792106b5593cec50bb7',
 policy_version='policy-v1',expires_at='2026-12-09T09:00:00Z',updated_at='2026-12-09T07:10:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a2000000-0000-4000-8000-000000000001' AND version=0;
INSERT INTO company_os.approval_events
(workspace_id,approval_request_id,from_state,to_state,actor_id,actor_kind,previous_version,new_version,reason,event_payload,occurred_at)
VALUES
(:'proof_workspace_id'::uuid,'a2000000-0000-4000-8000-000000000001','draft','requested',
 '12000000-0000-4000-8000-000000000001','ai_employee',0,1,'AI request','{"commandType":"request"}','2026-12-09T07:10:00Z');
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '12000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);
UPDATE company_os.approval_requests
SET state='approved',version=2,decision_outcome='approved',
 decided_by_actor_id='12000000-0000-4000-8000-000000000001',
 decided_at='2026-12-09T07:11:00Z',decision_reason=NULL,decision_findings='[]'::jsonb,
 updated_at='2026-12-09T07:11:00Z'
WHERE workspace_id=:'proof_workspace_id'::uuid AND id='a2000000-0000-4000-8000-000000000001' AND version=1;
ROLLBACK;
