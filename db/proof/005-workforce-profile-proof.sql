-- Disposable workforce directory persistence proof. Not a production migration.
-- Run after 001-004 principal, tenant and task/project proofs.

CREATE TABLE public.workforce_profiles (
  id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  name text NOT NULL,
  title text NOT NULL,
  department_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('human','ai')),
  role_level text NOT NULL CHECK (role_level IN ('executive','manager','specialist')),
  reports_to_profile_id uuid,
  principal_id uuid,
  principal_kind text CHECK (principal_kind IS NULL OR principal_kind IN ('human','agent')),
  status text NOT NULL CHECK (status IN ('planned','active','suspended','retired')),
  charter jsonb NOT NULL CHECK (jsonb_typeof(charter) = 'object'),
  charter_version integer NOT NULL CHECK (charter_version > 0),
  version integer NOT NULL CHECK (version >= 0),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id,id),
  CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
  CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  CHECK (char_length(btrim(department_id)) BETWEEN 1 AND 120),
  CHECK (
    (principal_id IS NULL AND principal_kind IS NULL)
    OR (principal_id IS NOT NULL AND principal_kind IS NOT NULL
      AND ((kind='human' AND principal_kind='human') OR (kind='ai' AND principal_kind='agent')))
  ),
  CHECK (reports_to_profile_id IS NULL OR reports_to_profile_id <> id),
  CONSTRAINT workforce_reporting_line_fk
    FOREIGN KEY (organization_id,reports_to_profile_id)
    REFERENCES public.workforce_profiles(organization_id,id) ON DELETE RESTRICT,
  CONSTRAINT workforce_principal_membership_fk
    FOREIGN KEY (organization_id,principal_id)
    REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX workforce_profile_principal_unique
  ON public.workforce_profiles(organization_id,principal_id)
  WHERE principal_id IS NOT NULL;
CREATE INDEX workforce_profiles_department_status_idx
  ON public.workforce_profiles(organization_id,department_id,status,role_level);

CREATE TABLE public.workforce_profile_charter_versions (
  organization_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  charter_version integer NOT NULL CHECK (charter_version > 0),
  charter jsonb NOT NULL CHECK (jsonb_typeof(charter) = 'object'),
  changed_by_principal_id uuid NOT NULL,
  changed_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id,profile_id,charter_version),
  CONSTRAINT workforce_charter_profile_fk
    FOREIGN KEY (organization_id,profile_id)
    REFERENCES public.workforce_profiles(organization_id,id) ON DELETE CASCADE,
  CONSTRAINT workforce_charter_actor_membership_fk
    FOREIGN KEY (organization_id,changed_by_principal_id)
    REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT
);

ALTER TABLE public.workforce_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY workforce_profiles_tenant_scope ON public.workforce_profiles
  FOR ALL TO company_os_runtime
  USING (organization_id = nullif(current_setting('app.organization_id',true),'')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id',true),'')::uuid);

ALTER TABLE public.workforce_profile_charter_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_profile_charter_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY workforce_charter_versions_tenant_scope ON public.workforce_profile_charter_versions
  FOR ALL TO company_os_runtime
  USING (organization_id = nullif(current_setting('app.organization_id',true),'')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id',true),'')::uuid);

ALTER TABLE public.workforce_profiles OWNER TO company_os_schema_owner;
ALTER TABLE public.workforce_profile_charter_versions OWNER TO company_os_schema_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.workforce_profiles TO company_os_runtime;
GRANT SELECT,INSERT ON public.workforce_profile_charter_versions TO company_os_runtime;

INSERT INTO public.workforce_profiles (
 id,organization_id,name,title,department_id,kind,role_level,reports_to_profile_id,
 principal_id,principal_kind,status,charter,charter_version,version,created_at,updated_at
) VALUES (
 '91000000-0000-4000-8000-000000000011',
 '10000000-0000-4000-8000-000000000001',
 'CEO','Founder & CEO','executive','human','executive',NULL,
 '11000000-0000-4000-8000-000000000001','human','active',
 '{"mission":"Lead company strategy and outcomes","expertise":"Company leadership and portfolio governance","competencyLimits":"All high-impact actions require explicit owner approval","deliverables":"Approved goals, priorities and decisions","qualityStandards":"Evidence-backed reporting and clear accountability","decisionRights":"Set company goals and approve consequential actions","successMeasures":"Portfolio outcomes, risk control and accepted deliverables","capabilities":["company-leadership"]}'::jsonb,
 1,0,'2026-12-04T10:00:00Z','2026-12-04T10:00:00Z'
);

INSERT INTO public.workforce_profile_charter_versions (
 organization_id,profile_id,charter_version,charter,changed_by_principal_id,changed_at
) VALUES (
 '10000000-0000-4000-8000-000000000001',
 '91000000-0000-4000-8000-000000000011',
 1,'{"mission":"Lead company strategy and outcomes","expertise":"Company leadership and portfolio governance","competencyLimits":"All high-impact actions require explicit owner approval","deliverables":"Approved goals, priorities and decisions","qualityStandards":"Evidence-backed reporting and clear accountability","decisionRights":"Set company goals and approve consequential actions","successMeasures":"Portfolio outcomes, risk control and accepted deliverables","capabilities":["company-leadership"]}'::jsonb,
 '11000000-0000-4000-8000-000000000001','2026-12-04T10:00:00Z'
);

DO $$
BEGIN
 IF (SELECT count(*) FROM public.workforce_profiles) <> 1 THEN
   RAISE EXCEPTION 'expected seeded workforce profile';
 END IF;
 IF (SELECT count(*) FROM public.workforce_profile_charter_versions) <> 1 THEN
   RAISE EXCEPTION 'expected immutable initial charter version';
 END IF;
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.workforce_profiles'::regclass) THEN
   RAISE EXCEPTION 'workforce profiles must FORCE ROW LEVEL SECURITY';
 END IF;
 IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid='public.workforce_profile_charter_versions'::regclass) THEN
   RAISE EXCEPTION 'workforce charter history must FORCE ROW LEVEL SECURITY';
 END IF;
END;
$$;

DO $$
BEGIN
 BEGIN
  INSERT INTO public.workforce_profiles (
   id,organization_id,name,title,department_id,kind,role_level,reports_to_profile_id,
   status,charter,charter_version,version,created_at,updated_at
  ) VALUES (
   '91000000-0000-4000-8000-000000000012',
   '10000000-0000-4000-8000-000000000001','Bad manager','Engineer','engineering',
   'ai','specialist','91000000-0000-4000-8000-000000000099',
   'planned','{}'::jsonb,1,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
  );
  RAISE EXCEPTION 'expected same-organization manager FK violation';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO public.workforce_profiles (
   id,organization_id,name,title,department_id,kind,role_level,principal_id,principal_kind,
   status,charter,charter_version,version,created_at,updated_at
  ) VALUES (
   '91000000-0000-4000-8000-000000000013',
   '10000000-0000-4000-8000-000000000001','Bad principal','Engineer','engineering',
   'ai','specialist','22000000-0000-4000-8000-000000000002','agent',
   'planned','{}'::jsonb,1,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
  );
  RAISE EXCEPTION 'expected same-organization principal membership FK violation';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
END;
$$;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='10000000-0000-4000-8000-000000000001';
DO $$
BEGIN
 IF (SELECT count(*) FROM public.workforce_profiles) <> 1 THEN
  RAISE EXCEPTION 'org one should see its workforce profile';
 END IF;
 IF (SELECT count(*) FROM public.workforce_profile_charter_versions) <> 1 THEN
  RAISE EXCEPTION 'org one should see its charter history';
 END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id='20000000-0000-4000-8000-000000000002';
DO $$
BEGIN
 IF (SELECT count(*) FROM public.workforce_profiles) <> 0 THEN
  RAISE EXCEPTION 'org two must not see org one workforce profiles';
 END IF;
 IF (SELECT count(*) FROM public.workforce_profile_charter_versions) <> 0 THEN
  RAISE EXCEPTION 'org two must not see org one charter history';
 END IF;
END;
$$;
COMMIT;
