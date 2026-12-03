-- Assertions run as the database owner unless a test explicitly SET ROLE.
DO $$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.assert_principal_has_matching_subtype('11000000-0000-4000-8000-000000000001');
  PERFORM public.assert_principal_has_matching_subtype('22000000-0000-4000-8000-000000000002');
  PERFORM public.assert_principal_has_matching_subtype('33000000-0000-4000-8000-000000000003');
  PERFORM public.assert_principal_has_matching_subtype('44000000-0000-4000-8000-000000000004');
  PERFORM public.assert_principal_has_matching_subtype('55000000-0000-4000-8000-000000000005');

  SELECT count(*) INTO v_count FROM public.principal_memberships;
  IF v_count <> 4 THEN
    RAISE EXCEPTION 'expected 4 memberships, got %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.projects;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'expected 2 seeded projects, got %', v_count;
  END IF;

  IF has_table_privilege('company_os_runtime', 'public.principals', 'SELECT') THEN
    RAISE EXCEPTION 'generic tenant runtime must not read the global principal registry';
  END IF;

  IF (SELECT rolbypassrls FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'tenant runtime must not have BYPASSRLS';
  END IF;

  IF NOT (
    SELECT relforcerowsecurity
      FROM pg_class
     WHERE oid = 'public.projects'::regclass
  ) THEN
    RAISE EXCEPTION 'projects must FORCE ROW LEVEL SECURITY';
  END IF;
END;
$$;

-- A tenant-safe composite FK prevents a project in org one from naming an
-- owner who is only a member of org two.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.projects
      (id, organization_id, key, name, owner_principal_id,
       created_by_principal_id, status, version, created_at, updated_at)
    VALUES
      ('83000000-0000-4000-8000-000000000003',
       '10000000-0000-4000-8000-000000000001',
       'cross-tenant-owner', 'Cross tenant owner must fail',
       '22000000-0000-4000-8000-000000000002',
       '11000000-0000-4000-8000-000000000001',
       'active', 0, '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z');

    RAISE EXCEPTION 'expected cross-organization owner FK violation';
  EXCEPTION
    WHEN foreign_key_violation THEN
      NULL;
  END;
END;
$$;

-- Project keys are unique only within an organization.
DO $project_key$
BEGIN
  BEGIN
    INSERT INTO public.projects
      (id, organization_id, key, name, owner_principal_id,
       created_by_principal_id, status, version, created_at, updated_at)
    VALUES
      ('85000000-0000-4000-8000-000000000005',
       '10000000-0000-4000-8000-000000000001',
       'ai-company-os', 'Duplicate project key',
       '11000000-0000-4000-8000-000000000001',
       '11000000-0000-4000-8000-000000000001',
       'active', 0, '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z');
    RAISE EXCEPTION 'expected duplicate project key to fail';
  EXCEPTION
    WHEN unique_violation THEN
      NULL;
  END;
END;
$project_key$;

-- Membership uniqueness is enforced independently of application code.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.principal_memberships
      (id, organization_id, principal_id, status, valid_from)
    VALUES
      ('75000000-0000-4000-8000-000000000005',
       '10000000-0000-4000-8000-000000000001',
       '11000000-0000-4000-8000-000000000001',
       'active', '2026-12-03T10:00:00Z');

    RAISE EXCEPTION 'expected duplicate organization membership to fail';
  EXCEPTION
    WHEN unique_violation THEN
      NULL;
  END;
END;
$$;

-- A revoked membership row still satisfies a relational FK. Authorization
-- must therefore check current membership status, not only FK existence.
BEGIN;
UPDATE public.principal_memberships
   SET status = 'revoked',
       revoked_at = '2026-12-03T10:01:00Z'
 WHERE organization_id = '10000000-0000-4000-8000-000000000001'
   AND principal_id = '11000000-0000-4000-8000-000000000001';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.projects
     WHERE organization_id = '10000000-0000-4000-8000-000000000001'
       AND owner_principal_id = '11000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'project should remain relationally valid after membership revocation';
  END IF;
END;
$$;
ROLLBACK;

-- No tenant context means no organization-scoped rows are visible.
BEGIN;
SET LOCAL ROLE company_os_runtime;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.organizations) <> 0 THEN
    RAISE EXCEPTION 'organization rows leaked without tenant context';
  END IF;
  IF (SELECT count(*) FROM public.principal_memberships) <> 0 THEN
    RAISE EXCEPTION 'membership rows leaked without tenant context';
  END IF;
  IF (SELECT count(*) FROM public.projects) <> 0 THEN
    RAISE EXCEPTION 'project rows leaked without tenant context';
  END IF;
END;
$$;
COMMIT;

-- Org one sees only its rows. A cross-org write is rejected by WITH CHECK.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.organizations) <> 1 THEN
    RAISE EXCEPTION 'org one did not see exactly one organization';
  END IF;
  IF (SELECT count(*) FROM public.principal_memberships) <> 3 THEN
    RAISE EXCEPTION 'org one did not see exactly its three memberships';
  END IF;
  IF (SELECT count(*) FROM public.projects) <> 1 THEN
    RAISE EXCEPTION 'org one did not see exactly its project';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.projects
     WHERE organization_id = '20000000-0000-4000-8000-000000000002'
  ) THEN
    RAISE EXCEPTION 'org two project visible to org one';
  END IF;

  BEGIN
    INSERT INTO public.projects
      (id, organization_id, key, name, owner_principal_id,
       created_by_principal_id, status, version, created_at, updated_at)
    VALUES
      ('84000000-0000-4000-8000-000000000004',
       '20000000-0000-4000-8000-000000000002',
       'cross-tenant-insert', 'Cross tenant insert must fail',
       '22000000-0000-4000-8000-000000000002',
       '22000000-0000-4000-8000-000000000002',
       'active', 0, '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z');

    RAISE EXCEPTION 'expected RLS write denial';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
END;
$$;
COMMIT;

-- Org two sees only its rows.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '20000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 1 THEN
    RAISE EXCEPTION 'org two did not see exactly its project';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.projects
     WHERE organization_id = '10000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'org one project visible to org two';
  END IF;
END;
$$;
COMMIT;

-- FORCE ROW LEVEL SECURITY also applies to the non-superuser table owner.
BEGIN;
SET LOCAL ROLE company_os_schema_owner;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 0 THEN
    RAISE EXCEPTION 'table owner bypassed forced RLS without tenant context';
  END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_schema_owner;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 1 THEN
    RAISE EXCEPTION 'table owner did not receive only its scoped rows under FORCE RLS';
  END IF;
END;
$$;
COMMIT;

-- Simulate a pooled connection reused for a different request: SET LOCAL must
-- not leak the previous transaction's organization context.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SET LOCAL app.organization_id = '10000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 1 THEN
    RAISE EXCEPTION 'first pooled transaction did not see org one';
  END IF;
END;
$$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_runtime;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.projects) <> 0 THEN
    RAISE EXCEPTION 'tenant context leaked across pooled transactions';
  END IF;
END;
$$;
COMMIT;


-- The pre-tenant identity lookup role can see only memberships belonging to
-- the principal established by the trusted authentication adapter.
BEGIN;
SET LOCAL ROLE company_os_identity_runtime;
DO $identity$
BEGIN
  IF (SELECT count(*) FROM public.principal_memberships) <> 0 THEN
    RAISE EXCEPTION 'identity lookup exposed memberships without principal context';
  END IF;
  IF has_table_privilege(current_user, 'public.principals', 'SELECT') THEN
    RAISE EXCEPTION 'identity lookup role can read the global principal registry';
  END IF;
  IF has_table_privilege(current_user, 'public.organizations', 'SELECT') THEN
    RAISE EXCEPTION 'identity lookup role can read organization rows';
  END IF;
  IF has_table_privilege(current_user, 'public.projects', 'SELECT') THEN
    RAISE EXCEPTION 'identity lookup role can read project rows';
  END IF;
  IF has_table_privilege(current_user, 'public.principal_memberships', 'INSERT') THEN
    RAISE EXCEPTION 'identity lookup role can modify memberships';
  END IF;
END;
$identity$;
COMMIT;

BEGIN;
SET LOCAL ROLE company_os_identity_runtime;
SET LOCAL app.authenticated_principal_id = '11000000-0000-4000-8000-000000000001';
DO $identity$
BEGIN
  IF (SELECT count(*) FROM public.principal_memberships) <> 1 THEN
    RAISE EXCEPTION 'identity lookup did not see exactly the verified principal membership';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.principal_memberships
     WHERE principal_id = '11000000-0000-4000-8000-000000000001'
       AND organization_id = '10000000-0000-4000-8000-000000000001'
       AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'identity lookup did not return the expected active membership';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.principal_memberships
     WHERE principal_id = '22000000-0000-4000-8000-000000000002'
  ) THEN
    RAISE EXCEPTION 'identity lookup exposed another principal membership';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.principal_memberships
     WHERE principal_id = '11000000-0000-4000-8000-000000000001'
       AND organization_id = '20000000-0000-4000-8000-000000000002'
  ) THEN
    RAISE EXCEPTION 'identity lookup exposed a membership outside the selected organization';
  END IF;
END;
$identity$;
COMMIT;

SELECT 'PostgreSQL principal/tenant and identity lookup proof assertions passed' AS result;
