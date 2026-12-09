-- Production department, workforce and dynamic-hiring foundation.
-- company_os_runtime is a non-login group role; backend login provisioning is separate.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='company_os_runtime') THEN CREATE ROLE company_os_runtime NOLOGIN NOINHERIT; END IF; END $$;
GRANT USAGE ON SCHEMA public TO company_os_runtime;
GRANT SELECT ON public.organizations,public.principals,public.principal_memberships TO company_os_runtime;
GRANT INSERT ON public.principals,public.principal_memberships TO company_os_runtime;
ALTER TABLE public.principal_memberships FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS company_os_runtime_membership_scope ON public.principal_memberships;
CREATE POLICY company_os_runtime_membership_scope ON public.principal_memberships FOR ALL TO company_os_runtime
 USING (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid)
 WITH CHECK (organization_id=nullif(current_setting('app.organization_id',true),'')::uuid);
DROP POLICY IF EXISTS company_os_runtime_principal_read ON public.principals;
CREATE POLICY company_os_runtime_principal_read ON public.principals FOR SELECT TO company_os_runtime
 USING (EXISTS (SELECT 1 FROM public.principal_memberships m WHERE m.principal_id=principals.id
 AND m.organization_id=nullif(current_setting('app.organization_id',true),'')::uuid AND m.status='active'
 AND m.valid_from<=CURRENT_TIMESTAMP AND (m.valid_until IS NULL OR m.valid_until>CURRENT_TIMESTAMP)));
DROP POLICY IF EXISTS company_os_runtime_agent_provision ON public.principals;
CREATE POLICY company_os_runtime_agent_provision ON public.principals FOR INSERT TO company_os_runtime
 WITH CHECK (principal_type IN ('agent','service','runtime_worker') AND nullif(current_setting('app.organization_id',true),'') IS NOT NULL);

CREATE TABLE IF NOT EXISTS public.departments (
 id text NOT NULL, organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 name text NOT NULL, purpose text NOT NULL DEFAULT '', parent_department_id text, manager_profile_id uuid,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')), version integer NOT NULL DEFAULT 0 CHECK(version>=0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(organization_id,id), CHECK(id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
 CHECK(char_length(btrim(name)) BETWEEN 1 AND 120), CHECK(char_length(purpose)<=2000),
 CHECK(parent_department_id IS NULL OR parent_department_id<>id),
 FOREIGN KEY(organization_id,parent_department_id) REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS departments_status_idx ON public.departments(organization_id,status,name);

CREATE TABLE IF NOT EXISTS public.workforce_profiles (
 id uuid NOT NULL, organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 name text NOT NULL, title text NOT NULL, department_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('human','ai')), role_level text NOT NULL CHECK(role_level IN ('executive','manager','specialist')),
 reports_to_profile_id uuid, principal_id uuid, principal_kind text CHECK(principal_kind IS NULL OR principal_kind IN ('human','agent')),
 status text NOT NULL CHECK(status IN ('planned','active','suspended','retired')),
 charter jsonb NOT NULL CHECK(jsonb_typeof(charter)='object'), charter_version integer NOT NULL CHECK(charter_version>0),
 version integer NOT NULL CHECK(version>=0), created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
 PRIMARY KEY(organization_id,id), CHECK(char_length(btrim(name)) BETWEEN 1 AND 200), CHECK(char_length(btrim(title)) BETWEEN 1 AND 200),
 CHECK((principal_id IS NULL AND principal_kind IS NULL) OR (principal_id IS NOT NULL AND principal_kind IS NOT NULL AND
 ((kind='human' AND principal_kind='human') OR (kind='ai' AND principal_kind='agent')))),
 CHECK(reports_to_profile_id IS NULL OR reports_to_profile_id<>id),
 FOREIGN KEY(organization_id,department_id) REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,reports_to_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS workforce_profile_principal_unique ON public.workforce_profiles(organization_id,principal_id) WHERE principal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS workforce_profiles_department_status_idx ON public.workforce_profiles(organization_id,department_id,status,role_level);
ALTER TABLE public.departments DROP CONSTRAINT IF EXISTS departments_manager_profile_fk;
ALTER TABLE public.departments ADD CONSTRAINT departments_manager_profile_fk FOREIGN KEY(organization_id,manager_profile_id)
 REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.workforce_profile_charter_versions (
 organization_id uuid NOT NULL, profile_id uuid NOT NULL, charter_version integer NOT NULL CHECK(charter_version>0),
 charter jsonb NOT NULL CHECK(jsonb_typeof(charter)='object'), changed_by_principal_id uuid NOT NULL, changed_at timestamptz NOT NULL,
 PRIMARY KEY(organization_id,profile_id,charter_version),
 FOREIGN KEY(organization_id,profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,changed_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS public.department_history (
 organization_id uuid NOT NULL, department_id text NOT NULL, version integer NOT NULL CHECK(version>=0),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'), event_type text NOT NULL,
 changed_by_principal_id uuid NOT NULL, changed_at timestamptz NOT NULL,
 PRIMARY KEY(organization_id,department_id,version),
 FOREIGN KEY(organization_id,department_id) REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,changed_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS public.workforce_requisitions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 source_task_id uuid, requested_by_principal_id uuid NOT NULL, requested_by_profile_id uuid, department_id text NOT NULL,
 title text NOT NULL, role_level text NOT NULL CHECK(role_level IN ('executive','manager','specialist')),
 employee_kind text NOT NULL DEFAULT 'ai' CHECK(employee_kind='ai'),
 required_capabilities text[] NOT NULL CHECK(cardinality(required_capabilities)>0),
 business_reason text NOT NULL, proposed_charter jsonb NOT NULL CHECK(jsonb_typeof(proposed_charter)='object'),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','awaiting_ceo_review','approved','sourcing','candidate_review','ready_to_activate','filled','rejected','cancelled')),
 candidate_profile_id uuid, decided_by_principal_id uuid, decision_reason text, idempotency_key text,
 version integer NOT NULL DEFAULT 0 CHECK(version>=0), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_id,id),
 FOREIGN KEY(organization_id,requested_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,requested_by_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,department_id) REFERENCES public.departments(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,candidate_profile_id) REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,decided_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 CHECK(char_length(btrim(title)) BETWEEN 1 AND 200), CHECK(char_length(btrim(business_reason)) BETWEEN 1 AND 4000),
 CHECK(array_position(required_capabilities,NULL) IS NULL), CHECK(idempotency_key IS NULL OR char_length(idempotency_key) BETWEEN 1 AND 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS workforce_requisitions_idempotency_idx ON public.workforce_requisitions(organization_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS workforce_requisitions_queue_idx ON public.workforce_requisitions(organization_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS workforce_requisitions_source_task_idx ON public.workforce_requisitions(organization_id,source_task_id) WHERE source_task_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.workforce_requisition_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL, requisition_id uuid NOT NULL,
 event_type text NOT NULL, from_status text, to_status text NOT NULL, payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(payload)='object'),
 actor_principal_id uuid NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(organization_id,requisition_id) REFERENCES public.workforce_requisitions(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,actor_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS workforce_requisition_events_timeline_idx ON public.workforce_requisition_events(organization_id,requisition_id,occurred_at,id);

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['departments','workforce_profiles','workforce_profile_charter_versions','department_history','workforce_requisitions','workforce_requisition_events'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('DROP POLICY IF EXISTS company_os_runtime_tenant_scope ON public.%I',t);
  EXECUTE format('CREATE POLICY company_os_runtime_tenant_scope ON public.%I FOR ALL TO company_os_runtime USING (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid) WITH CHECK (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.departments,public.workforce_profiles,public.workforce_requisitions TO company_os_runtime;
GRANT SELECT,INSERT ON public.workforce_profile_charter_versions,public.department_history,public.workforce_requisition_events TO company_os_runtime;
REVOKE UPDATE,DELETE ON public.workforce_profile_charter_versions,public.department_history,public.workforce_requisition_events FROM company_os_runtime;
COMMENT ON TABLE public.workforce_requisitions IS 'AI workforce hiring pipeline: role gap, charter, CEO decision, candidate and activation readiness. No model execution is implied.';
COMMENT ON TABLE public.workforce_requisition_events IS 'Append-only tenant-scoped audit timeline for AI employee hiring decisions.';
COMMENT ON COLUMN public.workforce_requisitions.source_task_id IS 'Originating task UUID; no FK until the task production schema is installed.';
COMMENT ON COLUMN public.workforce_requisitions.required_capabilities IS 'Stable capability identifiers used to compare existing workforce before proposing a new role.';
