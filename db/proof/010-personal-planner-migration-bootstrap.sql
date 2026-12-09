-- Isolated fixture for the production Personal Planner cloud migration.
-- This file is test-only and is never deployed to a Supabase project.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN CREATE ROLE company_os_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_backend') THEN CREATE ROLE company_os_backend LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS PASSWORD 'owner-session-proof'; END IF;
END;
$$;
ALTER ROLE company_os_backend LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS PASSWORD 'owner-session-proof';

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY,
  slug text NOT NULL
);
CREATE TABLE public.principal_memberships (
  id uuid PRIMARY KEY,
  principal_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  status text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  UNIQUE (principal_id, organization_id)
);
CREATE TABLE public.permission_catalog (
  permission_key text PRIMARY KEY,
  description text NOT NULL,
  risk_level text NOT NULL
);
CREATE TABLE public.organization_roles (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  role_key text NOT NULL,
  UNIQUE (organization_id, id)
);
CREATE TABLE public.organization_role_permissions (
  organization_id uuid NOT NULL,
  role_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES public.permission_catalog(permission_key),
  PRIMARY KEY (organization_id, role_id, permission_key)
);

GRANT USAGE ON SCHEMA public TO company_os_runtime;
GRANT SELECT ON public.principal_memberships TO company_os_runtime;

INSERT INTO public.organizations(id, slug) VALUES
 ('10000000-0000-4000-8000-000000000001', 'planner-org-one'),
 ('20000000-0000-4000-8000-000000000002', 'planner-org-two');

INSERT INTO public.principal_memberships(id, principal_id, organization_id, status, valid_from) VALUES
 ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active',now()),
 ('12000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','active',now()),
 ('22000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','active',now());

INSERT INTO public.organization_roles(id, organization_id, role_key) VALUES
 ('a0000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','founder-ceo');
