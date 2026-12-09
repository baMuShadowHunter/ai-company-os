-- Durable, tenant-scoped source identity and idempotency ledger for local/cloud imports.
-- This schema does not enable import writes; the transaction repository and CEO-approved
-- import command must be implemented before any cloud migration endpoint is exposed.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before import ledger installation';
  END IF;
  IF to_regclass('public.approval_requests') IS NULL
     OR to_regclass('public.projects') IS NULL
     OR to_regclass('public.tasks') IS NULL THEN
    RAISE EXCEPTION 'approval, project and task foundations must exist before import ledger installation';
  END IF;
END;
$$;

CREATE TABLE public.workspace_import_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  source_workspace_id text NOT NULL,
  source_record_kind text NOT NULL CHECK (source_record_kind IN ('project','task')),
  source_record_id text NOT NULL,
  idempotency_key text NOT NULL,
  source_fingerprint text NOT NULL CHECK (source_fingerprint ~ '^sha256:[a-f0-9]{64}$'),
  mapping_contract_version text NOT NULL,
  preview_hash text NOT NULL CHECK (preview_hash ~ '^sha256:[a-f0-9]{64}$'),
  approval_request_id uuid NOT NULL,
  approval_payload_hash text NOT NULL CHECK (approval_payload_hash ~ '^sha256:[a-f0-9]{64}$'),
  outcome text NOT NULL CHECK (outcome IN ('created','reused','skipped')),
  target_project_id uuid,
  target_task_id uuid,
  expected_target_version integer CHECK (expected_target_version IS NULL OR expected_target_version >= 0),
  committed_target_version integer CHECK (committed_target_version IS NULL OR committed_target_version >= 0),
  committed_by_principal_id uuid NOT NULL,
  mapping_decision jsonb NOT NULL CHECK (jsonb_typeof(mapping_decision) = 'object'),
  committed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, source_workspace_id, source_record_kind, source_record_id),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (organization_id, approval_request_id)
    REFERENCES public.approval_requests(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, target_project_id)
    REFERENCES public.projects(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, target_task_id)
    REFERENCES public.tasks(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, committed_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  CHECK (char_length(btrim(source_workspace_id)) BETWEEN 1 AND 200),
  CHECK (char_length(btrim(source_record_id)) BETWEEN 1 AND 200),
  CHECK (char_length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  CHECK (char_length(btrim(mapping_contract_version)) BETWEEN 1 AND 200),
  CHECK (
    (outcome = 'skipped'
      AND target_project_id IS NULL AND target_task_id IS NULL
      AND expected_target_version IS NULL AND committed_target_version IS NULL)
    OR
    (outcome IN ('created','reused')
      AND (
        (source_record_kind = 'project' AND target_project_id IS NOT NULL AND target_task_id IS NULL)
        OR (source_record_kind = 'task' AND target_task_id IS NOT NULL AND target_project_id IS NULL)
      )
      AND committed_target_version IS NOT NULL
      AND ((outcome = 'created' AND expected_target_version IS NULL)
        OR (outcome = 'reused' AND expected_target_version IS NOT NULL
          AND expected_target_version = committed_target_version))
    )
  )
);

CREATE INDEX workspace_import_ledger_workspace_idx
  ON public.workspace_import_ledger(organization_id, source_workspace_id, committed_at DESC);
CREATE INDEX workspace_import_ledger_approval_idx
  ON public.workspace_import_ledger(organization_id, approval_request_id);

ALTER TABLE public.workspace_import_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_import_ledger FORCE ROW LEVEL SECURITY;
CREATE POLICY company_os_runtime_tenant_scope
  ON public.workspace_import_ledger
  FOR ALL TO company_os_runtime
  USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);

REVOKE ALL PRIVILEGES ON TABLE public.workspace_import_ledger
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.workspace_import_ledger TO company_os_runtime;
REVOKE UPDATE, DELETE ON TABLE public.workspace_import_ledger FROM company_os_runtime;

CREATE OR REPLACE FUNCTION public.reject_workspace_import_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $ledger$
BEGIN
  RAISE EXCEPTION 'Workspace import ledger rows are immutable; append a new reviewed operation instead';
END;
$ledger$;

CREATE TRIGGER workspace_import_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.workspace_import_ledger
  FOR EACH ROW EXECUTE FUNCTION public.reject_workspace_import_ledger_mutation();

COMMENT ON TABLE public.workspace_import_ledger IS
  'Append-only organization-scoped source identity and idempotency outcomes. Target creation and this row must commit in the same tenant transaction.';
COMMENT ON COLUMN public.workspace_import_ledger.source_workspace_id IS
  'Stable browser workspace namespace preserved across backup restore; divergent copies conflict on changed source fingerprints.';
COMMENT ON COLUMN public.workspace_import_ledger.idempotency_key IS
  'Request retry key unique within the organization, never globally or across tenants.';
COMMENT ON COLUMN public.workspace_import_ledger.approval_request_id IS
  'Durable CEO approval reference bound to the exact preview and action payload hashes; application code verifies approved state, actor and expiry.';
