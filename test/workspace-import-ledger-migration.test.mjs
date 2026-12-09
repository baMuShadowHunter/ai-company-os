import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../db/legacy-migrations/20261205000300_workspace_import_ledger.sql", import.meta.url), "utf8");

test("workspace import ledger scopes source identity and idempotency to the organization", () => {
  assert.match(migration, /UNIQUE\s*\(organization_id,\s*source_workspace_id,\s*source_record_kind,\s*source_record_id\)/);
  assert.match(migration, /UNIQUE\s*\(organization_id,\s*idempotency_key\)/);
  assert.match(migration, /source_fingerprint\s+text NOT NULL CHECK \(source_fingerprint ~ '\^sha256:/);
});

test("workspace import ledger binds preview, CEO approval and committed target evidence", () => {
  assert.match(migration, /approval_request_id uuid NOT NULL/);
  assert.match(migration, /approval_payload_hash text NOT NULL/);
  assert.match(migration, /preview_hash text NOT NULL/);
  assert.match(migration, /committed_target_version integer/);
  assert.match(migration, /FOREIGN KEY \(organization_id, approval_request_id\)/);
  assert.match(migration, /FOREIGN KEY \(organization_id, target_project_id\)/);
  assert.match(migration, /FOREIGN KEY \(organization_id, target_task_id\)/);
});

test("workspace import ledger is tenant-isolated and append-only", () => {
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
  assert.match(migration, /GRANT SELECT, INSERT ON TABLE public\.workspace_import_ledger TO company_os_runtime/);
  assert.match(migration, /REVOKE UPDATE, DELETE ON TABLE public\.workspace_import_ledger FROM company_os_runtime/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON public\.workspace_import_ledger/);
});
