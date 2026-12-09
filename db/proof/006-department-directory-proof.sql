-- Department directory and manager accountability proof. Depends on workforce profiles from proof 005.
CREATE TABLE public.departments (
  id text NOT NULL CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(id)<=64),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  purpose text NOT NULL CHECK (char_length(purpose)<=2000),
  parent_department_id text,
  manager_profile_id uuid,
  status text NOT NULL CHECK (status IN ('active','archived')),
  version integer NOT NULL CHECK (version>=0),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id,id),
  CONSTRAINT department_parent_fk FOREIGN KEY (organization_id,parent_department_id)
    REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT,
  CONSTRAINT department_manager_fk FOREIGN KEY (organization_id,manager_profile_id)
    REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
  CHECK (parent_department_id IS NULL OR parent_department_id<>id)
);
CREATE UNIQUE INDEX department_manager_unique ON public.departments(organization_id,manager_profile_id) WHERE manager_profile_id IS NOT NULL;
CREATE INDEX departments_status_parent_idx ON public.departments(organization_id,status,parent_department_id,name);
CREATE TABLE public.department_history (
  organization_id uuid NOT NULL,
  department_id text NOT NULL,
  version integer NOT NULL CHECK (version>=0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
  event_type text NOT NULL,
  changed_by_principal_id uuid NOT NULL,
  changed_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id,department_id,version),
  FOREIGN KEY (organization_id,department_id) REFERENCES public.departments(organization_id,id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id,changed_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments FORCE ROW LEVEL SECURITY;
CREATE POLICY departments_tenant_scope ON public.departments FOR ALL TO company_os_runtime
  USING (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid)
  WITH CHECK (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid);
ALTER TABLE public.department_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_history FORCE ROW LEVEL SECURITY;
CREATE POLICY department_history_tenant_scope ON public.department_history FOR ALL TO company_os_runtime
  USING (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid)
  WITH CHECK (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid);
ALTER TABLE public.departments OWNER TO company_os_schema_owner;
ALTER TABLE public.department_history OWNER TO company_os_schema_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.departments TO company_os_runtime;
GRANT SELECT,INSERT ON public.department_history TO company_os_runtime;

INSERT INTO public.departments(id,organization_id,name,purpose,parent_department_id,manager_profile_id,status,version,created_at,updated_at)
VALUES
 ('executive','10000000-0000-4000-8000-000000000001','Executive','Company-wide leadership, strategy and governance.',NULL,'91000000-0000-4000-8000-000000000011','active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('engineering','10000000-0000-4000-8000-000000000001','Engineering','Software architecture, implementation, reliability and delivery.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('research','10000000-0000-4000-8000-000000000001','Research','Evidence gathering, source verification and analysis.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('product','10000000-0000-4000-8000-000000000001','Product','Product strategy, discovery, requirements and outcomes.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('design','10000000-0000-4000-8000-000000000001','Design','User experience, interaction design and visual systems.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('marketing','10000000-0000-4000-8000-000000000001','Marketing','Positioning, campaigns, growth and distribution.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('content','10000000-0000-4000-8000-000000000001','Content & Media','Editorial, content production, media and editing.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('finance','10000000-0000-4000-8000-000000000001','Finance','Budgets, financial reporting and spending controls.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('operations','10000000-0000-4000-8000-000000000001','Operations','Company processes, administration and delivery coordination.',NULL,NULL,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

ALTER TABLE public.workforce_profiles
  ADD CONSTRAINT workforce_department_fk
  FOREIGN KEY (organization_id,department_id)
  REFERENCES public.departments(organization_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT;

INSERT INTO public.department_history(organization_id,department_id,version,snapshot,event_type,changed_by_principal_id,changed_at)
SELECT organization_id,id,version,jsonb_build_object('id',id,'name',name,'purpose',purpose,'managerProfileId',manager_profile_id,'status',status,'version',version),'department.seeded', '11000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP
FROM public.departments WHERE organization_id='10000000-0000-4000-8000-000000000001';

DO $$ BEGIN
 IF (SELECT count(*) FROM public.departments WHERE organization_id='10000000-0000-4000-8000-000000000001')<>9 THEN RAISE EXCEPTION 'expected eight operating departments plus executive'; END IF;
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.departments'::regclass) THEN RAISE EXCEPTION 'departments must FORCE RLS'; END IF;
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.department_history'::regclass) THEN RAISE EXCEPTION 'department history must FORCE RLS'; END IF;
END $$;
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.departments)<>9 THEN RAISE EXCEPTION 'organization one should see nine departments'; END IF;
 IF (SELECT count(*) FROM public.department_history)<>9 THEN RAISE EXCEPTION 'organization one should see seeded department history'; END IF;
END $$;
COMMIT;
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='20000000-0000-4000-8000-000000000002';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.departments)<>0 THEN RAISE EXCEPTION 'organization two must not see organization one departments'; END IF;
 IF (SELECT count(*) FROM public.department_history)<>0 THEN RAISE EXCEPTION 'organization two must not see organization one department history'; END IF;
END $$;
COMMIT;
