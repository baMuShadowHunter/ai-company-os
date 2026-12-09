-- Dedicated non-inheriting login for the application connection pool.
-- Set its password through the Supabase dashboard; never commit or share it.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='company_os_backend') THEN
  CREATE ROLE company_os_backend LOGIN NOINHERIT;
 END IF;
END $$;
GRANT company_identity_reader, company_os_runtime TO company_os_backend;
