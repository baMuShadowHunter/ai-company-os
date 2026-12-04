-- Disposable task/project persistence proof. Not a production migration.
-- Run after 001-principal-tenant-proof.sql, 002-seed.sql and 003-assertions.sql.

CREATE TYPE public.task_state AS ENUM (
  'draft', 'ready', 'assigned', 'in_progress', 'blocked',
  'review', 'completed', 'failed', 'cancelled'
);

CREATE TABLE public.tasks (
  id uuid NOT NULL,
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  created_by_principal_id uuid NOT NULL,
  accountable_owner_principal_id uuid,
  assignee_principal_id uuid,
  state public.task_state NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  work_cycle integer NOT NULL DEFAULT 1 CHECK (work_cycle > 0),
  active_execution_run_id uuid,
  blockers jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(blockers) = 'array'),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(evidence) = 'array'),
  submitted_by_principal_id uuid,
  review jsonb CHECK (review IS NULL OR jsonb_typeof(review) = 'object'),
  failure_reason text,
  cancellation_reason text,
  scope_resource_type text,
  scope_resource_id text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, id),
  CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  CHECK (char_length(description) <= 20000),
  CHECK (
    (scope_resource_type IS NULL AND scope_resource_id IS NULL)
    OR
    (scope_resource_type IS NOT NULL AND scope_resource_id IS NOT NULL
      AND char_length(btrim(scope_resource_type)) > 0
      AND char_length(btrim(scope_resource_id)) > 0)
  ),
  CONSTRAINT tasks_project_tenant_fk
    FOREIGN KEY (organization_id, project_id)
    REFERENCES public.projects(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tasks_creator_membership_fk
    FOREIGN KEY (organization_id, created_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT,
  CONSTRAINT tasks_owner_membership_fk
    FOREIGN KEY (organization_id, accountable_owner_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT,
  CONSTRAINT tasks_assignee_membership_fk
    FOREIGN KEY (organization_id, assignee_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT
);

CREATE TABLE public.task_acceptance_criteria (
  organization_id uuid NOT NULL,
  task_id uuid NOT NULL,
  criterion_id text NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  description text NOT NULL,
  PRIMARY KEY (organization_id, task_id, criterion_id),
  UNIQUE (organization_id, task_id, position),
  CHECK (char_length(btrim(criterion_id)) BETWEEN 1 AND 120),
  CHECK (char_length(btrim(description)) BETWEEN 1 AND 2000),
  CONSTRAINT task_acceptance_criteria_task_fk
    FOREIGN KEY (organization_id, task_id)
    REFERENCES public.tasks(organization_id, id) ON DELETE CASCADE
);

CREATE INDEX tasks_project_state_idx
  ON public.tasks(organization_id, project_id, state);
CREATE INDEX tasks_assignee_idx
  ON public.tasks(organization_id, assignee_principal_id)
  WHERE assignee_principal_id IS NOT NULL;
CREATE INDEX task_acceptance_criteria_task_position_idx
  ON public.task_acceptance_criteria(organization_id, task_id, position);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY tasks_tenant_scope ON public.tasks
  FOR ALL TO company_os_runtime
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

ALTER TABLE public.task_acceptance_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_acceptance_criteria FORCE ROW LEVEL SECURITY;
CREATE POLICY task_acceptance_criteria_tenant_scope
  ON public.task_acceptance_criteria
  FOR ALL TO company_os_runtime
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
  );

ALTER TABLE public.tasks OWNER TO company_os_schema_owner;
ALTER TABLE public.task_acceptance_criteria OWNER TO company_os_schema_owner;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.tasks, public.task_acceptance_criteria TO company_os_runtime;

-- Task belongs to the org-one project and retains resource scope separately.
INSERT INTO public.tasks (
  id, organization_id, project_id, title, description,
  created_by_principal_id, accountable_owner_principal_id,
  state, version, work_cycle, scope_resource_type, scope_resource_id,
  created_at, updated_at
) VALUES (
  '91000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'Persist the first task aggregate',
  'Prove tenant-safe task and acceptance-criteria relationships.',
  '11000000-0000-4000-8000-000000000001',
  '11000000-0000-4000-8000-000000000001',
  'draft', 0, 1, 'project', '81000000-0000-4000-8000-000000000001',
  '2026-12-04T10:00:00Z', '2026-12-04T10:00:00Z'
);

INSERT INTO public.task_acceptance_criteria
  (organization_id, task_id, criterion_id, position, description)
VALUES
  ('10000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000001',
   'ac-1', 0, 'Task references a project in the same organization.'),
  ('10000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000001',
   'ac-2', 1, 'Acceptance criteria are stored as ordered child records.');

DO $$
BEGIN
  IF (SELECT count(*) FROM public.tasks) <> 1 THEN
    RAISE EXCEPTION 'expected exactly one proof task';
  END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 2 THEN
    RAISE EXCEPTION 'expected exactly two acceptance criteria';
  END IF;
  IF NOT (
    SELECT relforcerowsecurity FROM pg_class
     WHERE oid = 'public.tasks'::regclass
  ) THEN
    RAISE EXCEPTION 'tasks must FORCE ROW LEVEL SECURITY';
  END IF;
  IF NOT (
    SELECT relforcerowsecurity FROM pg_class
     WHERE oid = 'public.task_acceptance_criteria'::regclass
  ) THEN
    RAISE EXCEPTION 'task acceptance criteria must FORCE ROW LEVEL SECURITY';
  END IF;
END;
$$;

-- A task in org one cannot reference org two's project.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.tasks (
      id, organization_id, project_id, title, description,
      created_by_principal_id, state, version, work_cycle,
      created_at, updated_at
    ) VALUES (
      '92000000-0000-4000-8000-000000000002',
      '10000000-0000-4000-8000-000000000001',
      '82000000-0000-4000-8000-000000000002',
      'Cross-tenant project reference', '',
      '11000000-0000-4000-8000-000000000001',
      'draft', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    );
    RAISE EXCEPTION 'expected cross-organization project FK violation';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;
END;
$$;

-- Acceptance criteria cannot be attached to a task in another organization.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.task_acceptance_criteria
      (organization_id, task_id, criterion_id, position, description)
    VALUES (
      '20000000-0000-4000-8000-000000000002',
      '91000000-0000-4000-8000-000000000001',
      'cross-org', 0, 'Must fail'
    );
    RAISE EXCEPTION 'expected cross-organization task FK violation';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;
END;
$$;

-- Tenant runtime sees only its task rows and criteria.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.tasks) <> 1 THEN
    RAISE EXCEPTION 'org one must see exactly one task';
  END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 2 THEN
    RAISE EXCEPTION 'org one must see exactly two acceptance criteria';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.tasks
     WHERE organization_id <> '10000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'cross-organization task became visible';
  END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.tasks) <> 0 THEN
    RAISE EXCEPTION 'org two must not see org one tasks';
  END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 0 THEN
    RAISE EXCEPTION 'org two must not see org one acceptance criteria';
  END IF;
END;
$$;
COMMIT;

-- Without tenant context, no task data is visible.
BEGIN;
SET LOCAL ROLE company_os_runtime;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.tasks) <> 0 THEN
    RAISE EXCEPTION 'tasks visible without tenant context';
  END IF;
  IF (SELECT count(*) FROM public.task_acceptance_criteria) <> 0 THEN
    RAISE EXCEPTION 'acceptance criteria visible without tenant context';
  END IF;
END;
$$;
COMMIT;


-- Optimistic concurrency: exactly one writer may advance a given version.
DO $$
DECLARE
  first_update_count integer;
  stale_update_count integer;
BEGIN
  UPDATE public.tasks
     SET version = version + 1,
         updated_at = CURRENT_TIMESTAMP
   WHERE organization_id = '10000000-0000-4000-8000-000000000001'
     AND id = '91000000-0000-4000-8000-000000000001'
     AND version = 0;
  GET DIAGNOSTICS first_update_count = ROW_COUNT;

  UPDATE public.tasks
     SET version = version + 1,
         updated_at = CURRENT_TIMESTAMP
   WHERE organization_id = '10000000-0000-4000-8000-000000000001'
     AND id = '91000000-0000-4000-8000-000000000001'
     AND version = 0;
  GET DIAGNOSTICS stale_update_count = ROW_COUNT;

  IF first_update_count <> 1 THEN
    RAISE EXCEPTION 'the current task version must be updated exactly once';
  END IF;
  IF stale_update_count <> 0 THEN
    RAISE EXCEPTION 'a stale task version must not overwrite a newer version';
  END IF;
  IF (
    SELECT version FROM public.tasks
     WHERE organization_id = '10000000-0000-4000-8000-000000000001'
       AND id = '91000000-0000-4000-8000-000000000001'
  ) <> 1 THEN
    RAISE EXCEPTION 'task version must advance exactly once';
  END IF;
END;
$$;
