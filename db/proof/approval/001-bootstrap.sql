-- Isolated fixture for the production approval migration proof.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='company_os_runtime') THEN CREATE ROLE company_os_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO company_os_runtime;
CREATE TABLE public.organizations (id uuid PRIMARY KEY);
CREATE TABLE public.principal_memberships (
  id uuid PRIMARY KEY,
  principal_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  status text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  UNIQUE (principal_id, organization_id)
);
GRANT SELECT ON public.principal_memberships TO company_os_runtime;
CREATE TABLE public.permission_catalog (
  permission_key text PRIMARY KEY,
  description text NOT NULL,
  risk_level text NOT NULL
);
INSERT INTO public.organizations(id) VALUES
 ('10000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002');
INSERT INTO public.principal_memberships(id,principal_id,organization_id,status,valid_from) VALUES
 ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active',now()),
 ('12000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active',now()),
 ('22000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','active',now());
