-- Production work-management foundation matching the existing project/task repositories.
-- Depends on the canonical organizations and principal_memberships tables and
-- the company_os_runtime role established by migrations 002 and 003.
-- No company data is seeded by this migration.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before work-management schema installation';
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.principal_memberships'::regclass
       AND conname = 'principal_memberships_org_principal_unique'
  ) THEN
    ALTER TABLE public.principal_memberships
      ADD CONSTRAINT principal_memberships_org_principal_unique
      UNIQUE (organization_id, principal_id);
  END IF;
END;
$$;

CREATE TYPE public.project_status AS ENUM ('active', 'archived');
CREATE TYPE public.task_state AS ENUM (
  'draft', 'ready', 'assigned', 'in_progress', 'blocked',
  'review', 'completed', 'failed', 'cancelled'
);

CREATE TABLE public.projects (
  id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  key text NOT NULL,
  name text NOT NULL,
  owner_principal_id uuid NOT NULL,
  created_by_principal_id uuid NOT NULL,
  status public.project_status NOT NULL DEFAULT 'active',
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, key),
  CHECK (char_length(key) BETWEEN 1 AND 48),
  CHECK (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT projects_owner_membership_fk
    FOREIGN KEY (organization_id, owner_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT,
  CONSTRAINT projects_creator_membership_fk
    FOREIGN KEY (organization_id, created_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT
);

CREATE INDEX projects_owner_idx
  ON public.projects(organization_id, owner_principal_id);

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
    OR (scope_resource_type IS NOT NULL AND scope_resource_id IS NOT NULL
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

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['projects', 'tasks', 'task_acceptance_criteria'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY company_os_runtime_tenant_scope ON public.%I FOR ALL TO company_os_runtime USING (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid) WITH CHECK (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid)',
      table_name
    );
  END LOOP;
END;
$$;

REVOKE ALL PRIVILEGES ON TABLE
  public.projects, public.tasks, public.task_acceptance_criteria
FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO company_os_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.projects, public.tasks, public.task_acceptance_criteria
TO company_os_runtime;

COMMENT ON TABLE public.projects IS 'Tenant-scoped project aggregate used by the authenticated Company OS work-management API.';
COMMENT ON TABLE public.tasks IS 'Tenant-scoped task aggregate with optimistic versioning and structured lifecycle evidence.';
COMMENT ON TABLE public.task_acceptance_criteria IS 'Ordered, tenant-scoped acceptance criteria owned by a task; replaced atomically with task updates.';
COMMENT ON COLUMN public.tasks.active_execution_run_id IS 'Reserved execution-run reference; no FK until the production execution-run schema is installed.';
