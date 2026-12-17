BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_kind', 'founder', true);
INSERT INTO company_os.personal_planner_documents (
  workspace_id, items, version, created_by_actor_id, updated_by_actor_id
)
VALUES (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  '[]'::jsonb,
  1,
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'ffffffff-ffff-4fff-8fff-ffffffffffff'
);
ROLLBACK;
