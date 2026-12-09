DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_backend') THEN
    CREATE ROLE company_os_backend LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
  END IF;
END;
$$;

GRANT company_os_runtime TO company_os_backend;
