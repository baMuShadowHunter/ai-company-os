BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_kind', 'founder', true);
INSERT INTO company_os.approval_requests (workspace_id,id,requester_actor_id)
VALUES (
 'ffffffff-ffff-4fff-8fff-ffffffffffff',
 'a4000000-0000-4000-8000-000000000001',
 'ffffffff-ffff-4fff-8fff-ffffffffffff'
);
ROLLBACK;
