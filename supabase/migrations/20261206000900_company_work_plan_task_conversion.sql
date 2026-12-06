-- Atomic, idempotent conversion of an approved manager plan into unassigned draft tasks.
ALTER TABLE public.company_work_plans
  ADD COLUMN draft_tasks_created_at timestamptz,
  ADD COLUMN draft_tasks_created_by_principal_id uuid,
  ADD COLUMN draft_tasks_created_count integer,
  ADD CONSTRAINT company_work_plans_draft_task_creator_fk
    FOREIGN KEY (organization_id,draft_tasks_created_by_principal_id)
    REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
  ADD CONSTRAINT company_work_plans_draft_task_conversion_shape_check CHECK (
    (draft_tasks_created_at IS NULL AND draft_tasks_created_by_principal_id IS NULL AND draft_tasks_created_count IS NULL)
    OR
    (draft_tasks_created_at IS NOT NULL AND draft_tasks_created_by_principal_id IS NOT NULL
     AND draft_tasks_created_count IS NOT NULL AND draft_tasks_created_count > 0
     AND state='approved' AND version>=2)
  );

CREATE TABLE public.company_work_plan_task_links (
  organization_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  work_item_id text NOT NULL,
  task_id uuid NOT NULL,
  source_plan_version integer NOT NULL CHECK(source_plan_version>=1),
  accountable_manager_profile_id uuid NOT NULL,
  suggested_specialist_profile_id uuid NOT NULL,
  department_id text NOT NULL,
  required_capability text NOT NULL,
  deliverable text NOT NULL,
  evidence_requirement text NOT NULL,
  risk_level text NOT NULL CHECK(risk_level IN ('low','medium','high')),
  requires_ceo_approval boolean NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY(organization_id,plan_id,work_item_id),
  UNIQUE(organization_id,task_id),
  UNIQUE(organization_id,plan_id,task_id),
  CHECK(char_length(btrim(work_item_id)) BETWEEN 1 AND 120),
  CHECK(char_length(btrim(required_capability)) BETWEEN 1 AND 200),
  CHECK(char_length(btrim(deliverable)) BETWEEN 1 AND 4000),
  CHECK(char_length(btrim(evidence_requirement)) BETWEEN 1 AND 4000),
  FOREIGN KEY(organization_id,plan_id) REFERENCES public.company_work_plans(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(organization_id,task_id) REFERENCES public.tasks(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(organization_id,accountable_manager_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(organization_id,suggested_specialist_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(organization_id,department_id) REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT
);

CREATE TABLE public.company_work_plan_task_dependencies (
  organization_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  task_id uuid NOT NULL,
  depends_on_task_id uuid NOT NULL,
  position integer NOT NULL CHECK(position>=0),
  PRIMARY KEY(organization_id,task_id,depends_on_task_id),
  UNIQUE(organization_id,task_id,position),
  CHECK(task_id<>depends_on_task_id),
  FOREIGN KEY(organization_id,plan_id,task_id) REFERENCES public.company_work_plan_task_links(organization_id,plan_id,task_id) ON DELETE RESTRICT,
  FOREIGN KEY(organization_id,plan_id,depends_on_task_id) REFERENCES public.company_work_plan_task_links(organization_id,plan_id,task_id) ON DELETE RESTRICT
);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['company_work_plan_task_links','company_work_plan_task_dependencies'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',table_name);
    EXECUTE format(
      'CREATE POLICY company_os_runtime_tenant_scope ON public.%I FOR ALL TO company_os_runtime USING (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid) WITH CHECK (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid)',
      table_name
    );
  END LOOP;
END;
$$;

ALTER TABLE public.company_work_plan_task_links OWNER TO company_os_schema_owner;
ALTER TABLE public.company_work_plan_task_dependencies OWNER TO company_os_schema_owner;
GRANT SELECT,INSERT ON public.company_work_plan_task_links,public.company_work_plan_task_dependencies TO company_os_runtime;
REVOKE UPDATE,DELETE ON public.company_work_plan_task_links,public.company_work_plan_task_dependencies FROM company_os_runtime;

INSERT INTO public.permission_catalog(permission_key,description,risk_level)
VALUES('workflow.plan.tasks.create','Convert an approved manager plan into unassigned draft tasks as an authorized human executive.','high')
ON CONFLICT(permission_key) DO NOTHING;

INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,'workflow.plan.tasks.create'
FROM public.organization_roles r
WHERE r.role_key='founder-ceo' AND r.status='active'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.company_os_authorize_company_work_plan_task_creation(
  p_organization_id uuid,
  p_actor_principal_id uuid
) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,public
AS $function$
DECLARE v_principal_type text; v_assignment_id uuid;
BEGIN
  IF nullif(current_setting('app.organization_id',true),'')::uuid IS DISTINCT FROM p_organization_id
     OR p_actor_principal_id IS NULL THEN RETURN false; END IF;
  IF NOT public.company_os_lock_active_tenant_principals(p_organization_id,ARRAY[p_actor_principal_id]) THEN RETURN false; END IF;
  SELECT principal_type INTO v_principal_type FROM public.principals
   WHERE id=p_actor_principal_id AND status='active' FOR SHARE;
  IF v_principal_type IS DISTINCT FROM 'human' THEN RETURN false; END IF;
  SELECT a.id INTO v_assignment_id
  FROM public.principal_role_assignments a
  JOIN public.organization_roles r ON r.organization_id=a.organization_id AND r.id=a.role_id
  JOIN public.organization_role_permissions rp ON rp.organization_id=r.organization_id AND rp.role_id=r.id
  WHERE a.organization_id=p_organization_id AND a.principal_id=p_actor_principal_id
    AND a.status='active' AND a.revoked_at IS NULL
    AND a.valid_from<=CURRENT_TIMESTAMP AND (a.valid_until IS NULL OR a.valid_until>CURRENT_TIMESTAMP)
    AND r.status='active' AND r.role_level='executive'
    AND rp.permission_key='workflow.plan.tasks.create'
  ORDER BY a.id LIMIT 1 FOR SHARE OF a,r,rp;
  RETURN v_assignment_id IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_authorize_company_work_plan_task_creation(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_authorize_company_work_plan_task_creation(uuid,uuid) TO company_os_runtime;

CREATE OR REPLACE FUNCTION public.company_os_guard_work_plan_task_conversion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,public
AS $function$
DECLARE v_link_count integer; v_invalid_count integer;
BEGIN
  IF OLD.draft_tasks_created_at IS NOT NULL THEN
    IF NEW.draft_tasks_created_at IS DISTINCT FROM OLD.draft_tasks_created_at
       OR NEW.draft_tasks_created_by_principal_id IS DISTINCT FROM OLD.draft_tasks_created_by_principal_id
       OR NEW.draft_tasks_created_count IS DISTINCT FROM OLD.draft_tasks_created_count THEN
      RAISE EXCEPTION 'approved plan task conversion marker is immutable';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.draft_tasks_created_at IS NULL
     AND NEW.draft_tasks_created_by_principal_id IS NULL
     AND NEW.draft_tasks_created_count IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.state IS DISTINCT FROM 'approved' OR NEW.state IS DISTINCT FROM 'approved'
     OR NEW.version <> OLD.version + 1
     OR NEW.draft_tasks_created_at IS NULL
     OR NEW.draft_tasks_created_by_principal_id IS NULL
     OR NEW.draft_tasks_created_count IS NULL
     OR NEW.draft_tasks_created_count <= 0 THEN
    RAISE EXCEPTION 'invalid approved plan task conversion marker transition';
  END IF;

  SELECT count(*)::integer INTO v_link_count
  FROM public.company_work_plan_task_links
  WHERE organization_id=NEW.organization_id AND plan_id=NEW.id AND source_plan_version=OLD.version;

  IF v_link_count <> NEW.draft_tasks_created_count THEN
    RAISE EXCEPTION 'draft task conversion count does not match immutable provenance links';
  END IF;

  SELECT count(*)::integer INTO v_invalid_count
  FROM public.company_work_plan_task_links l
  JOIN public.tasks t ON t.organization_id=l.organization_id AND t.id=l.task_id
  WHERE l.organization_id=NEW.organization_id AND l.plan_id=NEW.id
    AND (t.state IS DISTINCT FROM 'draft' OR t.assignee_principal_id IS NOT NULL
      OR t.accountable_owner_principal_id IS NULL
      OR t.scope_resource_type IS DISTINCT FROM 'company_work_plan' OR t.scope_resource_id IS DISTINCT FROM NEW.id::text);

  IF v_invalid_count <> 0 THEN
    RAISE EXCEPTION 'plan conversion tasks must be unassigned accountable draft tasks';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.company_os_guard_work_plan_task_conversion() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_guard_work_plan_task_conversion() TO company_os_runtime;
CREATE TRIGGER company_os_guard_work_plan_task_conversion
BEFORE UPDATE OF draft_tasks_created_at,draft_tasks_created_by_principal_id,draft_tasks_created_count,version,state
ON public.company_work_plans
FOR EACH ROW EXECUTE FUNCTION public.company_os_guard_work_plan_task_conversion();

COMMENT ON TABLE public.company_work_plan_task_links IS
'Append-only provenance mapping from each approved plan work item to its unassigned draft task, preserving manager accountability, suggested specialist, capability, deliverable, evidence requirement and risk gate.';
COMMENT ON TABLE public.company_work_plan_task_dependencies IS
'Append-only dependency edges between draft tasks created from the same approved manager plan.';
COMMENT ON FUNCTION public.company_os_authorize_company_work_plan_task_creation(uuid,uuid) IS
'Atomically revalidates active human membership and explicit executive workflow.plan.tasks.create permission while locking authorization rows against concurrent revocation.';
