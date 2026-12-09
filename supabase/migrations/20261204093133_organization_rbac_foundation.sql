-- Persisted, deny-by-default organization roles and permissions.
CREATE TABLE IF NOT EXISTS public.permission_catalog (
 permission_key text PRIMARY KEY,
 description text NOT NULL,
 risk_level text NOT NULL CHECK(risk_level IN ('low','medium','high','critical')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(permission_key ~ '^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$'),
 CHECK(char_length(btrim(description)) BETWEEN 1 AND 500)
);
CREATE TABLE IF NOT EXISTS public.organization_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 role_key text NOT NULL,
 display_name text NOT NULL,
 role_level text NOT NULL CHECK(role_level IN ('executive','manager','specialist')),
 is_system_template boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_id,id),
 UNIQUE(organization_id,role_key),
 CHECK(role_key ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
 CHECK(char_length(btrim(display_name)) BETWEEN 1 AND 120)
);
CREATE TABLE IF NOT EXISTS public.organization_role_permissions (
 organization_id uuid NOT NULL,
 role_id uuid NOT NULL,
 permission_key text NOT NULL REFERENCES public.permission_catalog(permission_key) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(organization_id,role_id,permission_key),
 FOREIGN KEY(organization_id,role_id) REFERENCES public.organization_roles(organization_id,id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS public.principal_role_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL,
 principal_id uuid NOT NULL,
 role_id uuid NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','revoked')),
 valid_from timestamptz NOT NULL DEFAULT now(),
 valid_until timestamptz,
 revoked_at timestamptz,
 assigned_by_principal_id uuid,
 assigned_by_kind text NOT NULL DEFAULT 'system' CHECK(assigned_by_kind IN ('human','agent','service','system')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_id,id),
 FOREIGN KEY(organization_id,principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,role_id) REFERENCES public.organization_roles(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,assigned_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 CHECK(valid_until IS NULL OR valid_until>valid_from),
 CHECK((assigned_by_kind='system')=(assigned_by_principal_id IS NULL)),
 CHECK((status='revoked')=(revoked_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS principal_role_assignments_active_unique
 ON public.principal_role_assignments(organization_id,principal_id,role_id)
 WHERE status='active' AND revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS principal_role_assignments_principal_idx
 ON public.principal_role_assignments(organization_id,principal_id,status,valid_from);
CREATE TABLE IF NOT EXISTS public.resource_grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL,
 principal_id uuid NOT NULL,
 permission_key text NOT NULL REFERENCES public.permission_catalog(permission_key) ON DELETE RESTRICT,
 resource_type text NOT NULL,
 resource_id uuid NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
 valid_from timestamptz NOT NULL DEFAULT now(),
 valid_until timestamptz,
 revoked_at timestamptz,
 granted_by_principal_id uuid,
 granted_by_kind text NOT NULL DEFAULT 'system' CHECK(granted_by_kind IN ('human','agent','service','system')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(organization_id,principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,granted_by_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 CHECK(char_length(btrim(resource_type)) BETWEEN 1 AND 80),
 CHECK(valid_until IS NULL OR valid_until>valid_from),
 CHECK((granted_by_kind='system')=(granted_by_principal_id IS NULL)),
 CHECK((status='revoked')=(revoked_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS resource_grants_scope_idx
 ON public.resource_grants(organization_id,principal_id,resource_type,resource_id,permission_key,status);
CREATE TABLE IF NOT EXISTS public.principal_role_assignment_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL,
 assignment_id uuid NOT NULL,
 event_type text NOT NULL,
 actor_principal_id uuid,
 actor_kind text NOT NULL CHECK(actor_kind IN ('human','agent','service','system')),
 payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(payload)='object'),
 occurred_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(organization_id,assignment_id) REFERENCES public.principal_role_assignments(organization_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(organization_id,actor_principal_id) REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
 CHECK((actor_kind='system')=(actor_principal_id IS NULL))
);
CREATE INDEX IF NOT EXISTS principal_role_assignment_events_timeline_idx
 ON public.principal_role_assignment_events(organization_id,assignment_id,occurred_at,id);

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['organization_roles','organization_role_permissions','principal_role_assignments','resource_grants','principal_role_assignment_events'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY company_os_runtime_tenant_scope ON public.%I FOR ALL TO company_os_runtime USING (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid) WITH CHECK (organization_id=nullif(current_setting(''app.organization_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;
REVOKE ALL PRIVILEGES ON TABLE public.permission_catalog,public.organization_roles,public.organization_role_permissions,public.principal_role_assignments,public.resource_grants,public.principal_role_assignment_events FROM PUBLIC,anon,authenticated,service_role,company_os_runtime;
GRANT SELECT ON TABLE public.permission_catalog,public.organization_roles,public.organization_role_permissions,public.principal_role_assignments,public.resource_grants,public.principal_role_assignment_events TO company_os_runtime;

INSERT INTO public.permission_catalog(permission_key,description,risk_level) VALUES
 ('workforce.hiring.assess','Assess workforce capability gaps and draft role requisitions.','medium'),
 ('workforce.hiring.manage','Manage approved AI employee sourcing and candidate review.','high'),
 ('workforce.hiring.approve','Approve or reject AI employee requisitions as the authorized human executive.','high'),
 ('workforce.profiles.read','Read the organization workforce directory and role charters.','low'),
 ('workforce.profiles.manage','Create, update, suspend and retire workforce profiles within approved policy.','high'),
 ('projects.read','Read company project records.','low'),
 ('tasks.read','Read company task records.','low'),
 ('tasks.create','Create company task records.','medium'),
 ('tasks.assign','Assign tasks to authorized workforce profiles.','medium'),
 ('company.settings.manage','Change organization-level operating settings.','critical'),
 ('audit.read','Read organization audit and governance history.','high')
ON CONFLICT(permission_key) DO NOTHING;

INSERT INTO public.organization_roles(organization_id,role_key,display_name,role_level,is_system_template)
SELECT o.id,v.role_key,v.display_name,v.role_level,true
FROM public.organizations o
CROSS JOIN (VALUES
 ('founder-ceo','Founder & CEO','executive'),
 ('hr-talent-manager','HR & Talent Manager','manager'),
 ('department-manager','Department Manager','manager'),
 ('specialist','Specialist','specialist')
) AS v(role_key,display_name,role_level)
WHERE o.slug='personal-company'
ON CONFLICT(organization_id,role_key) DO NOTHING;

INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p ON
 (r.role_key='founder-ceo' AND p.permission_key IN ('workforce.hiring.assess','workforce.hiring.manage','workforce.hiring.approve','workforce.profiles.read','workforce.profiles.manage','projects.read','tasks.read','tasks.create','tasks.assign','company.settings.manage','audit.read'))
 OR (r.role_key='hr-talent-manager' AND p.permission_key IN ('workforce.hiring.assess','workforce.hiring.manage','workforce.profiles.read','tasks.read'))
 OR (r.role_key='department-manager' AND p.permission_key IN ('workforce.hiring.assess','workforce.hiring.manage','workforce.profiles.read','projects.read','tasks.read','tasks.create','tasks.assign'))
 OR (r.role_key='specialist' AND p.permission_key IN ('workforce.profiles.read','tasks.read'))
WHERE r.organization_id=(SELECT id FROM public.organizations WHERE slug='personal-company')
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

WITH founder AS (
 SELECT o.id AS organization_id,w.principal_id
 FROM public.organizations o
 JOIN public.workforce_profiles w ON w.organization_id=o.id
 WHERE o.slug='personal-company' AND w.title='Founder & CEO' AND w.status='active' AND w.principal_id IS NOT NULL
), founder_role AS (
 SELECT r.id,r.organization_id FROM public.organization_roles r JOIN founder f ON f.organization_id=r.organization_id
 WHERE r.role_key='founder-ceo'
)
INSERT INTO public.principal_role_assignments(organization_id,principal_id,role_id,status,valid_from,assigned_by_principal_id,assigned_by_kind,created_at)
SELECT f.organization_id,f.principal_id,r.id,'active',now(),NULL,'system',now()
FROM founder f JOIN founder_role r ON r.organization_id=f.organization_id
WHERE NOT EXISTS(SELECT 1 FROM public.principal_role_assignments a WHERE a.organization_id=f.organization_id AND a.principal_id=f.principal_id AND a.role_id=r.id AND a.status='active' AND a.revoked_at IS NULL);

INSERT INTO public.principal_role_assignment_events(organization_id,assignment_id,event_type,actor_principal_id,actor_kind,payload,occurred_at)
SELECT a.organization_id,a.id,'role_assignment.bootstrapped',NULL,'system',jsonb_build_object('roleKey','founder-ceo','source','founder-bootstrap'),now()
FROM public.principal_role_assignments a
JOIN public.organization_roles r ON r.organization_id=a.organization_id AND r.id=a.role_id
WHERE r.role_key='founder-ceo'
AND NOT EXISTS(SELECT 1 FROM public.principal_role_assignment_events e WHERE e.assignment_id=a.id AND e.event_type='role_assignment.bootstrapped');
