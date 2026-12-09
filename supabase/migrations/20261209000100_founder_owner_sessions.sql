-- Single-owner server sessions. Raw bearer tokens are never stored.
-- The app_private schema is not exposed through Supabase's public Data API.
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA app_private TO company_os_backend;

CREATE TABLE IF NOT EXISTS app_private.owner_sessions (
  token_hash text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CHECK (expires_at > created_at),
  CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS owner_sessions_expiry_idx
  ON app_private.owner_sessions (expires_at)
  WHERE revoked_at IS NULL;

ALTER TABLE app_private.owner_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.owner_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS owner_session_backend_only ON app_private.owner_sessions;
CREATE POLICY owner_session_backend_only
  ON app_private.owner_sessions
  FOR ALL
  TO company_os_backend
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE app_private.owner_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_private.owner_sessions TO company_os_backend;

COMMENT ON TABLE app_private.owner_sessions IS
  'Revocable owner-only browser sessions. Stores only the digest of a random session token; never stores the raw cookie value.';
