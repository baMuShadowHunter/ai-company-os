SELECT id AS workspace_id FROM company_os.workspaces WHERE singleton_key IS TRUE \gset proof_
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '12000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);
UPDATE company_os.approval_payload_snapshots
SET payload_snapshot='{"tampered":true}'
WHERE workspace_id=:'proof_workspace_id'::uuid
  AND approval_request_id='a1000000-0000-4000-8000-000000000001';
ROLLBACK;
