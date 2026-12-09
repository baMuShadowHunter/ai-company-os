-- Assertions for the private owner session migration, run only in the isolated proof database.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'app_private') THEN
    RAISE EXCEPTION 'private application schema is missing';
  END IF;
  IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'app_private.owner_sessions'::regclass) THEN
    RAISE EXCEPTION 'owner sessions must enable and force RLS';
  END IF;
  IF NOT has_schema_privilege('company_os_backend', 'app_private', 'USAGE') THEN
    RAISE EXCEPTION 'restricted backend role is missing private schema usage';
  END IF;
  IF NOT has_table_privilege('company_os_backend', 'app_private.owner_sessions', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'restricted backend role is missing session table privileges';
  END IF;
  IF has_schema_privilege('anon', 'app_private', 'USAGE') OR has_schema_privilege('authenticated', 'app_private', 'USAGE') OR has_schema_privilege('service_role', 'app_private', 'USAGE') THEN
    RAISE EXCEPTION 'an API-facing role has access to the private application schema';
  END IF;
  IF has_table_privilege('anon', 'app_private.owner_sessions', 'SELECT') OR has_table_privilege('authenticated', 'app_private.owner_sessions', 'SELECT') OR has_table_privilege('service_role', 'app_private.owner_sessions', 'SELECT') THEN
    RAISE EXCEPTION 'an API-facing role has direct owner session access';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname='app_private' AND tablename='owner_sessions' AND roles @> ARRAY['company_os_backend']::name[] AND cmd='ALL') <> 1 THEN
    RAISE EXCEPTION 'the owner session table must have a single backend-only RLS policy';
  END IF;
END;
$$;
