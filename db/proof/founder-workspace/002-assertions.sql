SELECT workspace_id::text, founder_actor_id::text
  FROM company_os.bootstrap_founder_context()
\gset founder_

DO $$
DECLARE
  workspace_count integer;
  founder_count integer;
  function_is_secdef boolean;
  function_config text[];
  runtime_bypass boolean;
  backend_table_read boolean;
  backend_function_execute boolean;
  legacy_fk_count integer;
BEGIN
  SELECT count(*) INTO workspace_count FROM company_os.workspaces;
  SELECT count(*) INTO founder_count FROM company_os.actors WHERE actor_kind = 'founder';
  IF workspace_count <> 1 OR founder_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one workspace and one Founder actor; found %, %', workspace_count, founder_count;
  END IF;

  SELECT p.prosecdef, p.proconfig
    INTO function_is_secdef, function_config
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'company_os'
     AND p.proname = 'bootstrap_founder_context';
  IF NOT function_is_secdef OR NOT ('search_path=pg_catalog, company_os' = ANY(function_config)) THEN
    RAISE EXCEPTION 'Founder bootstrap function must be SECURITY DEFINER with a fixed search_path';
  END IF;

  SELECT rolbypassrls INTO runtime_bypass FROM pg_roles WHERE rolname = 'company_os_runtime';
  IF runtime_bypass THEN RAISE EXCEPTION 'Runtime role must not BYPASSRLS'; END IF;

  SELECT has_table_privilege('company_os_backend', 'company_os.workspaces', 'SELECT')
    INTO backend_table_read;
  SELECT has_function_privilege('company_os_backend', 'company_os.bootstrap_founder_context()', 'EXECUTE')
    INTO backend_function_execute;
  IF backend_table_read OR NOT backend_function_execute THEN
    RAISE EXCEPTION 'Backend login must execute only the bootstrap function, not read workspace tables directly';
  END IF;

  SELECT count(*) INTO legacy_fk_count
    FROM pg_constraint
   WHERE conrelid IN (
     'company_os.workspaces'::regclass,
     'company_os.actors'::regclass,
     'company_os.personal_planner_documents'::regclass,
     'company_os.workspace_documents'::regclass
   )
     AND confrelid IN (
       'public.organizations'::regclass,
       'public.principals'::regclass,
       'public.principal_memberships'::regclass
     );
  IF legacy_fk_count <> 0 THEN
    RAISE EXCEPTION 'New Founder schema must not reference legacy organization/principal/membership tables';
  END IF;
END;
$$;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'founder_workspace_id', true);
SELECT set_config('app.actor_id', :'founder_founder_actor_id', true);
SELECT set_config('app.actor_kind', 'founder', true);

DO $$
DECLARE visible_workspaces integer;
DECLARE visible_actors integer;
BEGIN
  SELECT count(*) INTO visible_workspaces FROM company_os.workspaces;
  SELECT count(*) INTO visible_actors FROM company_os.actors;
  IF visible_workspaces <> 1 OR visible_actors <> 1 THEN
    RAISE EXCEPTION 'Valid Founder context must see its singleton workspace and Founder actor';
  END IF;
END;
$$;

INSERT INTO company_os.personal_planner_documents (
  workspace_id, items, version, created_by_actor_id, updated_by_actor_id
)
VALUES (
  :'founder_workspace_id'::uuid,
  '[]'::jsonb,
  1,
  :'founder_founder_actor_id'::uuid,
  :'founder_founder_actor_id'::uuid
);

UPDATE company_os.personal_planner_documents
   SET items = '[{"id":"proof-item","title":"isolated proof","kind":"note","priority":"low","date":"","startTime":"","endTime":"","details":"","status":"open"}]'::jsonb,
       version = version + 1,
       updated_by_actor_id = :'founder_founder_actor_id'::uuid,
       updated_at = clock_timestamp()
 WHERE workspace_id = :'founder_workspace_id'::uuid
   AND version = 1;

DO $$
DECLARE planner_version integer;
BEGIN
  SELECT version INTO planner_version
    FROM company_os.personal_planner_documents;
  IF planner_version <> 2 THEN
    RAISE EXCEPTION 'Planner compare-and-swap proof expected version 2, found %', planner_version;
  END IF;
END;
$$;

DO $$
DECLARE backend_can_read_workspace_document boolean;
BEGIN
  SELECT has_table_privilege('company_os_backend', 'company_os.workspace_documents', 'SELECT')
    INTO backend_can_read_workspace_document;
  IF backend_can_read_workspace_document THEN
    RAISE EXCEPTION 'Backend login must not read the workspace document table directly';
  END IF;
END;
$$;

INSERT INTO company_os.workspace_documents (
  workspace_id, state, version, created_by_actor_id, updated_by_actor_id
)
VALUES (
  :'founder_workspace_id'::uuid,
  '{
    "workspaceId":"browser-source-id",
    "projects":[{"id":"project-1","name":"Project","key":"project","unknownField":"preserve-me"}],
    "tasks":[{"id":"task-1","title":"Task","projectId":"project-1","custom":{"keep":true}}],
    "people":[{"id":"role-ceo","name":"Founder"}],
    "decisions":[{"id":"decision-1","title":"Decision","extra":"retain"}],
    "plans":[{"id":"plan-1","title":"Plan"}],
    "futureTopLevel":{"source":"old-browser"}
  }'::jsonb,
  1,
  :'founder_founder_actor_id'::uuid,
  :'founder_founder_actor_id'::uuid
);

UPDATE company_os.workspace_documents
   SET state = jsonb_set(state, '{projects,0,unknownField}', '"preserved-after-update"'::jsonb, false),
       version = version + 1,
       updated_by_actor_id = :'founder_founder_actor_id'::uuid,
       updated_at = clock_timestamp()
 WHERE workspace_id = :'founder_workspace_id'::uuid
   AND version = 1;

DO $$
DECLARE document_version integer;
DECLARE source_workspace_id text;
DECLARE unknown_project_field text;
DECLARE unknown_top_level text;
BEGIN
  SELECT version, state->>'workspaceId',
         state->'projects'->0->>'unknownField',
         state->'futureTopLevel'->>'source'
    INTO document_version, source_workspace_id, unknown_project_field, unknown_top_level
    FROM company_os.workspace_documents
   WHERE workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid;

  IF document_version <> 2 THEN
    RAISE EXCEPTION 'Workspace document compare-and-swap expected version 2, found %', document_version;
  END IF;
  IF source_workspace_id <> 'browser-source-id' THEN
    RAISE EXCEPTION 'Browser workspace ID provenance was not preserved';
  END IF;
  IF unknown_project_field <> 'preserved-after-update' OR unknown_top_level <> 'old-browser' THEN
    RAISE EXCEPTION 'Unknown workspace payload fields were not preserved losslessly';
  END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_id', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
SELECT set_config('app.actor_kind', 'founder', true);
DO $$
DECLARE visible_workspaces integer;
DECLARE visible_actors integer;
DECLARE visible_planners integer;
DECLARE visible_workspace_documents integer;
BEGIN
  SELECT count(*) INTO visible_workspaces FROM company_os.workspaces;
  SELECT count(*) INTO visible_actors FROM company_os.actors;
  SELECT count(*) INTO visible_planners FROM company_os.personal_planner_documents;
  SELECT count(*) INTO visible_workspace_documents FROM company_os.workspace_documents;
  IF visible_workspaces <> 0 OR visible_actors <> 0 OR visible_planners <> 0 OR visible_workspace_documents <> 0 THEN
    RAISE EXCEPTION 'Mismatched workspace context must see no Founder records';
  END IF;
END;
$$;
ROLLBACK;

RESET ROLE;
SET ROLE company_os_backend;
SELECT * FROM company_os.bootstrap_founder_context();
RESET ROLE;
