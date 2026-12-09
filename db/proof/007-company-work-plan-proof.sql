-- Durable manager plan proposal persistence. Depends on project, workforce and department proofs.
CREATE TABLE public.company_work_plans (
 id uuid NOT NULL,
 organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 project_id uuid NOT NULL,
 proposed_by_principal_id uuid NOT NULL,
 manager_profile_id uuid NOT NULL,
 state text NOT NULL CHECK (state='awaiting_ceo_review'),
 high_risk_approval_required boolean NOT NULL,
 plan jsonb NOT NULL CHECK (jsonb_typeof(plan)='object'),
 version integer NOT NULL DEFAULT 0 CHECK (version=0),
 created_at timestamptz NOT NULL,
 PRIMARY KEY (organization_id,id),
 FOREIGN KEY (organization_id,project_id) REFERENCES public.projects(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY (organization_id,proposed_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 FOREIGN KEY (organization_id,manager_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
 CHECK (plan->>'id'=id::text),
 CHECK (plan->>'proposingManagerProfileId'=manager_profile_id::text),
 CHECK (char_length(btrim(plan->>'goal')) BETWEEN 1 AND 4000),
 CHECK (jsonb_typeof(plan->'workItems')='array' AND jsonb_array_length(plan->'workItems')>0)
);
CREATE INDEX company_work_plans_project_created_idx ON public.company_work_plans(organization_id,project_id,created_at DESC);
CREATE TABLE public.company_work_plan_history (
 organization_id uuid NOT NULL,
 plan_id uuid NOT NULL,
 version integer NOT NULL CHECK (version>=0),
 snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
 event_type text NOT NULL,
 changed_by_principal_id uuid NOT NULL,
 changed_at timestamptz NOT NULL,
 PRIMARY KEY (organization_id,plan_id,version),
 FOREIGN KEY (organization_id,plan_id) REFERENCES public.company_work_plans(organization_id,id) ON DELETE CASCADE,
 FOREIGN KEY (organization_id,changed_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
ALTER TABLE public.company_work_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_work_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY company_work_plans_tenant_scope ON public.company_work_plans FOR ALL TO company_os_runtime
 USING(organization_id=nullif(current_setting('app.organization_id',true),'')::uuid)
 WITH CHECK(organization_id=nullif(current_setting('app.organization_id',true),'')::uuid);
ALTER TABLE public.company_work_plan_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_work_plan_history FORCE ROW LEVEL SECURITY;
CREATE POLICY company_work_plan_history_tenant_scope ON public.company_work_plan_history FOR ALL TO company_os_runtime
 USING(organization_id=nullif(current_setting('app.organization_id',true),'')::uuid)
 WITH CHECK(organization_id=nullif(current_setting('app.organization_id',true),'')::uuid);
ALTER TABLE public.company_work_plans OWNER TO company_os_schema_owner;
ALTER TABLE public.company_work_plan_history OWNER TO company_os_schema_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.company_work_plans TO company_os_runtime;
GRANT SELECT,INSERT ON public.company_work_plan_history TO company_os_runtime;
DO $$ BEGIN
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.company_work_plans'::regclass) THEN RAISE EXCEPTION 'company work plans must FORCE RLS'; END IF;
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.company_work_plan_history'::regclass) THEN RAISE EXCEPTION 'company work plan history must FORCE RLS'; END IF;
END $$;
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.company_work_plans)<>0 THEN RAISE EXCEPTION 'no plan proposals should exist before integration tests'; END IF;
END $$;
COMMIT;
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='20000000-0000-4000-8000-000000000002';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.company_work_plans)<>0 THEN RAISE EXCEPTION 'org two must not see org one plan proposals'; END IF;
END $$;
COMMIT;
