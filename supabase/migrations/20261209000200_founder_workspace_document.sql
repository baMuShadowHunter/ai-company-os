-- Full Founder workspace document. Browser workspaceId is retained inside
-- the payload for migration provenance; access is keyed only by the database
-- singleton workspace resolved through company_os.bootstrap_founder_context().

-- A previous Founder migration revokes this temporary membership after its
-- own owner-scoped work. Acquire it only for this migration and always revoke.
GRANT company_os_schema_owner TO postgres;
SET ROLE company_os_schema_owner;

CREATE TABLE IF NOT EXISTS company_os.workspace_documents (
  workspace_id uuid PRIMARY KEY
    REFERENCES company_os.workspaces(id) ON DELETE RESTRICT,
  state jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by_actor_id uuid NOT NULL,
  updated_by_actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (jsonb_typeof(state) = 'object'),
  CHECK (
    state ? 'projects'
    AND state ? 'tasks'
    AND state ? 'people'
    AND state ? 'decisions'
    AND state ? 'plans'
    AND jsonb_typeof(state -> 'projects') = 'array'
    AND jsonb_typeof(state -> 'tasks') = 'array'
    AND jsonb_typeof(state -> 'people') = 'array'
    AND jsonb_typeof(state -> 'decisions') = 'array'
    AND jsonb_typeof(state -> 'plans') = 'array'
  ),
  FOREIGN KEY (workspace_id, created_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, updated_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT
);

ALTER TABLE company_os.workspace_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.workspace_documents FORCE ROW LEVEL SECURITY;

CREATE POLICY company_os_runtime_workspace_document_owner
  ON company_os.workspace_documents
  FOR ALL TO company_os_runtime
  USING (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM company_os.actors AS actor
       WHERE actor.workspace_id = workspace_documents.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.actor_kind = 'founder'
         AND actor.status = 'active'
    )
  )
  WITH CHECK (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM company_os.actors AS actor
       WHERE actor.workspace_id = workspace_documents.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.actor_kind = 'founder'
         AND actor.status = 'active'
    )
  );

RESET ROLE;
REVOKE company_os_schema_owner FROM postgres;

REVOKE ALL ON company_os.workspace_documents
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend;
GRANT SELECT, INSERT, UPDATE ON company_os.workspace_documents
  TO company_os_runtime;
REVOKE DELETE ON company_os.workspace_documents FROM company_os_runtime;

COMMENT ON TABLE company_os.workspace_documents IS
  'Versioned JSONB snapshot of the five Founder workspace collections. Source record IDs, timestamps, unknown fields and browser workspaceId provenance are preserved verbatim. Database singleton workspace_id is authoritative.';
